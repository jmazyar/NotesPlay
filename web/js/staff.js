// staff.js — draws a song on music staves with VexFlow (vendor/vexflow.js → global `VexFlow`).
// Two or more parts are drawn as a "grand staff": one staff above the other,
// joined by a brace, with notes that sound together drawn above each other.
import { prettyName, baseDuration, isDotted, noteForStep, keyAccidentals, inKey, KEYS, DURATIONS } from "./music.js";
import { timeline, beatsOf, sortChord, barStarts, timeOf, countLength, lengthsFor } from "./song.js";

const STEP_WIDTH = 50; // pixels per moment in time, roughly
const BAR_WIDTH = 14; // and per bar line
const STAFF_GAP = 110; // pixels between the staves of a grand staff
const ROW_GAP = 130; // extra pixels per row of staves (room for ledger lines and names)
const SELECTED = "#e07a2c"; // warm orange (the note that plays is coloured by the CSS: .playing)
/** One colour per letter, when notes are coloured by pitch (the piano's labels use the same ones). */
export const NOTE_COLOURS = { C: "#e03131", D: "#e8590c", E: "#c99700", F: "#2f9e44", G: "#0c8599", A: "#5f3dc4", B: "#c2255c" };

/**
 * Draw `song` inside `element` (a box for an interactive drawing, or a <canvas> for a picture).
 *   options.highlight: index in the song's timeline that is playing now (or -1)
 *   options.selected:  { part, index, end } of the selected events, index to end (or null)
 *   options.showNames: write the note names under the notes
 *   options.colours:   colour each note head by its letter (C red, D orange…)
 *   options.onSelect(part, index, extend): called when a note is clicked or tapped
 *                     (extend: with Shift, to select up to it)
 *   options.onMove(part, index, steps): a note was dragged up (+) or down (−) this many
 *                     lines and spaces. Mouse: any note; touch: the selected one (so a
 *                     finger elsewhere still scrolls)
 *   options.onAdd(part, index, note): called when an empty spot is tapped; the new
 *                     note belongs at `index` of the part (where it was tapped)
 *   options.width:     the width to draw (default: the box's width)
 * Returns { setPlaying(index) }: moves the highlight to another moment of the timeline
 * (or none, with -1) without drawing everything again, which is too slow while playing.
 */
export function drawStaff(element, song, { highlight = -1, selected = null, showNames = true, colours = false, onSelect, onMove, onAdd, width } = {}) {
  const { Renderer, Stave, StaveNote, GhostNote, BarNote, Barline, Accidental, Annotation, Formatter, Voice, StaveConnector, Dot, Beam, StaveTie } = VexFlow;
  const toCanvas = element instanceof HTMLCanvasElement;
  const scroll = element.scrollTop; // redrawing must not jump back to the top
  if (!toCanvas) element.innerHTML = "";

  const steps = timeline(song);
  width ??= Math.max(320, element.clientWidth || 600); // the inside of the box
  const parts = song.parts;
  const { beats, unit } = timeOf(song);
  const count = countLength(song); // eighths and sixteenths are beamed per counted beat
  const pickup = song.pickup || 0;
  const bars = barStarts(song);
  const rows = splitIntoRows(bars, steps, Math.max(1, Math.floor((width - 110) / STEP_WIDTH)), pickup > 0);
  // When each event starts, per part; rows take their events in turn (one pass over the song).
  const eventStarts = parts.map((part) => {
    let time = 0;
    return part.events.map((event) => {
      const start = time;
      time += beatsOf(event);
      return start;
    });
  });
  const nextEvent = parts.map(() => 0);
  const isSelected = (part, index) =>
    selected != null && selected.part === part && index >= selected.index && index <= (selected.end ?? selected.index);
  // The sharps, flats and naturals written so far in the current bar, per part and note.
  // A bar too long for one row goes on in the next row, and so do its signs.
  const shownIn = parts.map(() => ({}));
  // A note that lasts past the end of its row goes on at the start of the next one.
  const carry = parts.map(() => null);
  const key = KEYS[song.key] ? song.key : "C";
  const fromKey = keyAccidentals(key); // the sharps or flats every bar starts with
  const rowHeight = (parts.length - 1) * STAFF_GAP + ROW_GAP;

  const renderer = new Renderer(element, toCanvas ? Renderer.Backends.CANVAS : Renderer.Backends.SVG);
  renderer.resize(width, rows.length * rowHeight + 20);
  const ctx = renderer.getContext();
  if (toCanvas) {
    ctx.save();
    ctx.setFillStyle("#ffffff");
    ctx.fillRect(0, 0, width, rows.length * rowHeight + 20); // a picture needs paper behind the notes
    ctx.restore();
  }
  const targets = []; // clickable notes: { note, part, index, row, start }
  const placed = []; // every stave drawn: { stave, part, row }

  rows.forEach((row, r) => {
    const top = 10 + r * rowHeight;
    const last = r === rows.length - 1;
    const staves = parts.map((part, p) => {
      const left = parts.length > 1 ? 20 : 8; // room for the brace, or the bar number
      const stave = new Stave(left, top + p * STAFF_GAP, width - left - 1);
      stave.addClef(part.clef);
      if (key !== "C") stave.addKeySignature(key);
      if (r === 0) stave.addTimeSignature(`${beats}/${unit}`);
      else if (p === 0 && row.startsBar) stave.setMeasure(row.firstBar); // the bar number, to find your place
      if (last) stave.setEndBarType(Barline.type.END); // the double line at the very end
      else if (!rows[r + 1].startsBar) stave.setEndBarType(Barline.type.NONE); // the bar goes on in the next row
      return stave.setContext(ctx);
    });
    // All staves start their notes at the same x, so notes line up in time.
    const startX = Math.max(...staves.map((s) => s.getNoteStartX()));
    staves.forEach((s) => s.setNoteStartX(startX).draw());
    staves.forEach((stave, p) => placed.push({ stave, part: p, row: r }));
    if (parts.length > 1) {
      new StaveConnector(staves[0], staves.at(-1)).setType("brace").setContext(ctx).draw();
      new StaveConnector(staves[0], staves.at(-1)).setType("singleLeft").setContext(ctx).draw();
    }

    // Bar lines inside this row (its start and end are drawn by the staff itself).
    const lines = bars.filter((b) => b > row.from + 1e-9 && b < row.to - 1e-9);

    // Build one voice per part with the events that start in this row.
    // Gaps (a part that is silent while another plays) are filled with invisible notes.
    const beams = [];
    const ties = []; // [first note, last note, how many notes]; null = the edge of the row
    const voices = parts.map((part, p) => {
      const tickables = [];
      let group = []; // eighths and sixteenths in the same beat get one beam
      const closeGroup = () => {
        if (group.length > 1) beams.push(new Beam(group, true));
        group = [];
      };
      let cursor = row.from, nextLine = 0;
      let shown = row.startsBar ? {} : shownIn[p]; // the sharps, flats and naturals written in this bar so far, by note
      /** The sign each note needs in front of it: only when the key and the bar so far do not give it already. */
      const signsFor = (notes) => notes.map((n) => {
        const name = n.letter + n.octave;
        const now = shown[name] ?? fromKey[n.letter] ?? "";
        shown[name] = n.accidental;
        return n.accidental === now ? null : n.accidental || "n";
      });
      let tieFrom = null; // the last piece of a note that goes on
      /**
       * Draw the part of an event from `t` to `end` that lies in this row, in pieces
       * tied together where it crosses a bar line.
       */
      const pieces = (event, index, eventStart, t, end, first) => {
        const stop = Math.min(end, row.to);
        closeGroup();
        while (t < stop - 1e-9) {
          moveTo(t, true);
          const line = lines.find((l) => l > t + 1e-9 && l < stop - 1e-9) ?? stop;
          // Written lengths up to the bar line; a leftover too short for them (after a
          // dotted sixteenth) becomes a 32nd note.
          const lengths = lengthsFor(line - t);
          const written = lengths.reduce((sum, d) => sum + DURATIONS[d].beats, 0);
          for (const duration of [...lengths, ...fill(line - t - written)]) {
            const note = add(makeNote(event, part.clef, duration, first ? signsFor(sortChord(event.notes)) : null, first), index, eventStart);
            if (event.notes.length && (tieFrom || !first)) ties.push([tieFrom, note, event.notes.length]);
            tieFrom = event.notes.length ? note : null;
            first = false;
          }
          t = cursor = line; // always on to the bar line, so this loop ends whatever the lengths
        }
        if (end > row.to + 1e-9) {
          if (tieFrom) ties.push([tieFrom, null, event.notes.length]);
          carry[p] = { event, index, eventStart, end };
        }
        tieFrom = null;
      };
      const add = (note, index, start) => {
        if (isSelected(p, index)) {
          note.setStyle({ fillStyle: SELECTED, strokeStyle: SELECTED });
        }
        tickables.push(note);
        targets.push({ note, part: p, index, row: r, start });
        return note;
      };
      /** Move on to time `t` with invisible notes, drawing the bar lines on the way. */
      const moveTo = (t, lineAtT) => {
        while (nextLine < lines.length && (lines[nextLine] < t - 1e-9 || (lineAtT && lines[nextLine] < t + 1e-9))) {
          const line = lines[nextLine++];
          if (line < cursor - 1e-9) continue; // a long note lasts over this bar line
          for (const gap of fill(line - cursor)) tickables.push(new GhostNote({ duration: gap }));
          tickables.push(new BarNote());
          shown = {}; // a sharp or flat lasts until the bar line
          closeGroup(); // beams never cross a bar line
          cursor = line;
        }
        for (const gap of fill(t - cursor)) tickables.push(new GhostNote({ duration: gap }));
        cursor = Math.max(cursor, t);
      };
      if (carry[p]) {
        const { event, index, eventStart, end } = carry[p];
        carry[p] = null;
        tieFrom = null;
        pieces(event, index, eventStart, row.from, end, false);
      }
      let index = nextEvent[p];
      for (; index < part.events.length && eventStarts[p][index] < row.to - 1e-9; index++) {
        const event = part.events[index];
        const start = eventStarts[p][index];
        const time = start + beatsOf(event);
        const before = cursor;
        moveTo(start, true);
        // A note that crosses a bar line (or the end of the row) is drawn as tied pieces.
        if (time > row.to + 1e-9 || lines.some((l) => l > start + 1e-9 && l < time - 1e-9)) {
          pieces(event, index, start, start, time, true);
          continue;
        }
        const note = add(makeNote(event, part.clef, event.duration, signsFor(sortChord(event.notes)), true), index, start);
        // Beams: short notes (not rests) that start and end within the same counted beat, one after another.
        const short = event.notes.length > 0 && ["8", "16"].includes(baseDuration(event.duration));
        const beat = Math.floor((start - pickup) / count + 1e-9);
        const fitsBeat = Math.floor((time - pickup) / count - 1e-9) === beat;
        if (!short || !fitsBeat || start > before + 1e-9 || (group.length && group.beat !== beat)) closeGroup();
        if (short && fitsBeat) {
          group.push(note);
          group.beat = beat;
        }
        cursor = time;
      }
      nextEvent[p] = index;
      shownIn[p] = shown;
      closeGroup();
      return { tickables, moveTo, end: () => cursor, stave: staves[p] };
    });
    // Voices must be equally long to be formatted together.
    const end = Math.max(...voices.map((v) => v.end()));
    for (const v of voices) v.moveTo(end, false);

    const vfVoices = voices.filter((v) => v.tickables.length).map((v) => {
      const voice = new Voice().setMode(Voice.Mode.SOFT).addTickables(v.tickables);
      return { voice, stave: v.stave };
    });
    if (vfVoices.length === 0) return;
    const formatter = new Formatter();
    for (const { voice } of vfVoices) formatter.joinVoices([voice]);
    // A full row uses the whole width; a short row keeps its notes close together.
    const wanted = row.count * STEP_WIDTH + lines.length * BAR_WIDTH;
    formatter.format(vfVoices.map((v) => v.voice), Math.min(width - startX - 30, last ? wanted : Infinity));
    for (const { voice, stave } of vfVoices) voice.draw(ctx, stave);
    for (const beam of beams) beam.setContext(ctx).draw();
    for (const [firstNote, lastNote, n] of ties) {
      const indexes = [...Array(n).keys()];
      new StaveTie({ firstNote, lastNote, firstIndexes: indexes, lastIndexes: indexes }).setContext(ctx).draw();
    }
  });

  if (toCanvas) return { setPlaying() {} };
  const svg = element.querySelector("svg");
  // VexFlow also sets the size on the box itself; the box must keep following
  // the page width, so take that off again.
  element.style.width = "";
  element.style.height = "";
  if (onAdd) addNotesByTapping(svg);

  // The notes' SVG groups, in the order they were drawn (the order of `targets`).
  const groups = svg.querySelectorAll(".vf-stavenote");
  const groupOf = groups.length === targets.length ? (i) => groups[i] : (i) => targets[i].note.getSVGElement();

  // The notes that sound at each moment, to light them up while playing.
  const byTime = new Map();
  targets.forEach(({ start }, i) => {
    const el = groupOf(i);
    if (!el) return;
    if (!byTime.has(start)) byTime.set(start, []);
    byTime.get(start).push(el);
  });
  let lit = [];
  function setPlaying(index) {
    for (const el of lit) el.classList.remove("playing");
    lit = byTime.get(steps[index]?.time) ?? [];
    for (const el of lit) el.classList.add("playing");
  }
  setPlaying(highlight);

  // Invisible boxes over the notes make them easy to tap, even on a phone.
  // They are added all at once, and one listener on the drawing serves them all.
  if (onSelect) {
    const boxes = document.createDocumentFragment();
    for (const { note, part, index } of targets) {
      const box = note.getBoundingBox();
      const stave = note.getStave();
      const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      rect.setAttribute("x", box.getX() - 8);
      rect.setAttribute("y", stave.getYForLine(0) - 30);
      rect.setAttribute("width", box.getW() + 16);
      rect.setAttribute("height", stave.getYForLine(4) - stave.getYForLine(0) + 60);
      rect.setAttribute("class", isSelected(part, index) ? "note-target chosen" : "note-target");
      rect.dataset.part = part;
      rect.dataset.index = index;
      boxes.append(rect);
    }
    svg.append(boxes);
    let dragged = false; // a drag ends with a click, which must not select
    svg.addEventListener("click", (event) => {
      const target = event.target.closest?.(".note-target");
      if (dragged) dragged = false;
      else if (target) onSelect(Number(target.dataset.part), Number(target.dataset.index), event.shiftKey);
    });
    if (onMove) dragNotes(svg, () => (dragged = true));
  }
  element.scrollTop = scroll; // last: it makes the browser lay out the new drawing

  /**
   * Tapping an empty spot adds a note there: its height on the staff gives the
   * pitch, and the notes around it give its place in the music. A faint note
   * head follows the pointer to show where the note will go.
   */
  function addNotesByTapping(svg) {
    const NS = "http://www.w3.org/2000/svg";
    const area = document.createElementNS(NS, "rect");
    area.setAttribute("class", "staff-add");
    area.setAttribute("width", "100%");
    area.setAttribute("height", "100%");
    area.setAttribute("fill", "transparent");
    svg.insertBefore(area, svg.firstChild); // below everything, so notes stay tappable
    const ghost = document.createElementNS(NS, "g");
    ghost.setAttribute("class", "staff-ghost");
    ghost.innerHTML = '<ellipse rx="6.5" ry="4.6" transform="rotate(-20)"></ellipse><text y="-10" text-anchor="middle"></text>';
    ghost.style.display = "none";
    svg.appendChild(ghost);

    /** The stave, step and note under a point, or null when it is too far from any staff. */
    const spotAt = (event) => {
      const point = svg.createSVGPoint();
      point.x = event.clientX;
      point.y = event.clientY;
      const { x, y } = point.matrixTransform(svg.getScreenCTM().inverse());
      let best = null;
      for (const item of placed) {
        const bottom = item.stave.getYForLine(4);
        const half = (bottom - item.stave.getYForLine(0)) / 8; // half a space
        const step = Math.round((bottom - y) / half); // 0 = bottom line, 1 = space above, ...
        if (step < -6 || step > 14) continue; // up to 3 ledger lines below or above
        const distance = Math.abs(y - (bottom - 4 * half));
        if (!best || distance < best.distance) best = { ...item, step, distance, x, y: bottom - step * half };
      }
      if (!best || best.x < best.stave.getNoteStartX() - 10) return null;
      best.note = noteForStep(best.step, parts[best.part].clef);
      return best;
    };

    svg.addEventListener("pointermove", (event) => {
      const spot = event.target.closest?.(".note-target") ? null : spotAt(event);
      ghost.style.display = spot ? "" : "none";
      if (!spot) return;
      ghost.setAttribute("transform", `translate(${spot.x} ${spot.y})`);
      ghost.querySelector("text").textContent = prettyName(inKey(spot.note, key), false);
    });
    svg.addEventListener("pointerleave", () => (ghost.style.display = "none"));
    area.addEventListener("click", (event) => {
      const spot = spotAt(event);
      if (!spot) return;
      // Its place: before the first note of this staff row that is right of the tap.
      const row = targets.filter((t) => t.part === spot.part && t.row === spot.row);
      const after = row.filter((t) => t.note.getAbsoluteX() > spot.x).map((t) => t.index);
      const index = after.length ? Math.min(...after)
        : row.length ? Math.max(...row.map((t) => t.index)) + 1
        : song.parts[spot.part].events.length;
      onAdd(spot.part, index, inKey(spot.note, key)); // a tap on the F line in G major means F♯
    });
  }

  return { setPlaying };

  /** Drag a note up or down: it follows the pointer by lines and spaces, and is changed when let go. */
  function dragNotes(svg, onDragged) {
    let drag = null;
    svg.addEventListener("pointerdown", (event) => {
      const rect = event.target.closest?.(".note-target");
      if (!rect || event.button > 0) return;
      if (event.pointerType !== "mouse" && !rect.classList.contains("chosen")) return; // a finger elsewhere scrolls
      const part = Number(rect.dataset.part), index = Number(rect.dataset.index);
      // The notes that move: this one, or all the selected ones when it is one of them (as onMove changes them).
      const together = isSelected(part, index) ? (t) => isSelected(t.part, t.index) : (t) => t.part === part && t.index === index;
      const mine = targets.map((t, i) => (together(t) ? groupOf(i) : null)).filter(Boolean);
      const stave = targets.find((t) => t.part === part && t.index === index).note.getStave();
      const half = stave.getSpacingBetweenLines() / 2; // one line or space
      drag = { part, index, mine, half, y: event.clientY, scale: svg.getScreenCTM()?.d || 1, steps: 0 };
      rect.setPointerCapture?.(event.pointerId);
    });
    svg.addEventListener("pointermove", (event) => {
      if (!drag) return;
      const steps = Math.round((drag.y - event.clientY) / (drag.half * drag.scale));
      if (steps === drag.steps) return;
      drag.steps = steps;
      for (const group of drag.mine) group.setAttribute("transform", `translate(0 ${-steps * drag.half})`);
    });
    const end = () => {
      if (!drag) return;
      const { part, index, steps } = drag;
      drag = null;
      if (steps) {
        onDragged();
        onMove(part, index, steps);
      }
    };
    svg.addEventListener("pointerup", end);
    svg.addEventListener("pointercancel", () => {
      for (const group of drag?.mine ?? []) group.removeAttribute("transform");
      drag = null;
    });
  }

  /**
   * A VexFlow note for `event`, `length` long. `signs`: the sharp, flat or natural
   * to write in front of each note of the chord (null: none). `named`: write the names under it.
   */
  function makeNote(event, clef, length, signs, named) {
    const duration = baseDuration(length);
    const dots = isDotted(length) ? 1 : 0;
    if (event.notes.length === 0) {
      // A rest; "b/4" (or "d/3" in bass clef) puts it in the middle of the staff.
      const rest = new StaveNote({ clef, keys: [clef === "bass" ? "d/3" : "b/4"], duration: `${duration}r`, dots });
      if (dots) Dot.buildAndAttach([rest], { all: true });
      return rest;
    }
    const notes = sortChord(event.notes);
    const note = new StaveNote({
      clef,
      keys: notes.map((n) => `${n.letter.toLowerCase()}${n.accidental}/${n.octave}`),
      duration,
      dots,
      autoStem: true,
    });
    if (dots) Dot.buildAndAttach([note], { all: true }); // a dot after every note of a chord
    if (colours) notes.forEach((n, i) => note.setKeyStyle(i, { fillStyle: NOTE_COLOURS[n.letter], strokeStyle: NOTE_COLOURS[n.letter] }));
    signs?.forEach((sign, i) => sign && note.addModifier(new Accidental(sign), i));
    if (showNames && named) {
      const label = notes.map((n) => prettyName(n, false)).join("/");
      note.addModifier(new Annotation(label).setVerticalJustification(Annotation.VerticalJustify.BOTTOM), 0);
    }
    return note;
  }
}

/** Invisible note lengths that fill `beats` beats. */
function fill(beats) {
  const out = [];
  for (const [d, b] of [["w", 4], ["h", 2], ["q", 1], ["8", 0.5], ["16", 0.25], ["32", 0.125]]) {
    while (beats >= b - 1e-9) {
      out.push(d);
      beats -= b;
    }
  }
  return out;
}

/**
 * Split the music into rows of staves that fit the width: whole bars where possible,
 * `fits` moments in time per row at most. A bar too long for one row is split.
 * Each row: { from, to } in beats, startsBar (false when it goes on with the bar of the
 * row before), and firstBar, the number of the bar it starts with (a pickup is bar 0).
 */
function splitIntoRows(bars, steps, fits, pickup) {
  const rows = [];
  let current = null;
  let next = 0; // the first step not in a bar yet
  bars.forEach((from, i) => {
    const to = bars[i + 1] ?? Infinity;
    const inBar = [];
    while (next < steps.length && steps[next].time < to - 1e-9) inBar.push(steps[next++]);
    const n = Math.max(1, inBar.length);
    if (current && current.count + n <= fits) {
      current.count += n;
      return;
    }
    for (let k = 0; k < n; k += fits) {
      current = { from: k ? inBar[k].time : from, count: Math.min(fits, n - k), startsBar: !k, firstBar: pickup ? i : i + 1 };
      rows.push(current);
    }
  });
  rows.forEach((row, r) => (row.to = rows[r + 1]?.from ?? Infinity));
  return rows;
}
