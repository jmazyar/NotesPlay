// staff.js — draws a song on music staves with VexFlow (vendor/vexflow.js → global `VexFlow`).
// Two or more parts are drawn as a "grand staff": one staff above the other,
// joined by a brace, with notes that sound together drawn above each other.
import { prettyName, baseDuration, isDotted, noteForStep } from "./music.js";
import { timeline, beatsOf, sortChord, barStarts, timeOf, countLength } from "./song.js";

const STEP_WIDTH = 50; // pixels per moment in time, roughly
const BAR_WIDTH = 14; // and per bar line
const STAFF_GAP = 110; // pixels between the staves of a grand staff
const ROW_GAP = 130; // extra pixels per row of staves (room for ledger lines and names)
const SELECTED = "#e07a2c"; // warm orange (the note that plays is coloured by the CSS: .playing)

/**
 * Draw `song` inside `element` (a box for an interactive drawing, or a <canvas> for a picture).
 *   options.highlight: index in the song's timeline that is playing now (or -1)
 *   options.selected:  { part, index } of the selected event (or null)
 *   options.showNames: write the note names under the notes
 *   options.onSelect(part, index): called when a note is clicked or tapped
 *   options.onAdd(part, index, note): called when an empty spot is tapped; the new
 *                     note belongs at `index` of the part (where it was tapped)
 *   options.width:     the width to draw (default: the box's width)
 * Returns { setPlaying(index) }: moves the highlight to another moment of the timeline
 * (or none, with -1) without drawing everything again, which is too slow while playing.
 */
export function drawStaff(element, song, { highlight = -1, selected = null, showNames = true, onSelect, onAdd, width } = {}) {
  const { Renderer, Stave, StaveNote, GhostNote, BarNote, Barline, Accidental, Annotation, Formatter, Voice, StaveConnector, Dot, Beam } = VexFlow;
  const toCanvas = element instanceof HTMLCanvasElement;
  const scroll = element.scrollTop; // redrawing must not jump back to the top
  if (!toCanvas) element.innerHTML = "";

  const steps = timeline(song);
  width ??= Math.max(320, element.clientWidth || 600); // the inside of the box
  const parts = song.parts;
  const { beats, unit } = timeOf(song);
  const count = countLength(song); // eighths and sixteenths are beamed per counted beat
  const pickup = song.pickup || 0;
  const rows = splitIntoRows(song, steps, Math.max(1, Math.floor((width - 110) / STEP_WIDTH)));
  const bars = barStarts(song);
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
      if (r === 0) stave.addTimeSignature(`${beats}/${unit}`);
      else if (p === 0 && row.firstBar) stave.setMeasure(row.firstBar); // the bar number, to find your place
      if (last) stave.setEndBarType(Barline.type.END); // the double line at the very end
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
    const voices = parts.map((part, p) => {
      const tickables = [];
      let group = []; // eighths and sixteenths in the same beat get one beam
      const closeGroup = () => {
        if (group.length > 1) beams.push(new Beam(group, true));
        group = [];
      };
      let cursor = row.from, nextLine = 0;
      /** Move on to time `t` with invisible notes, drawing the bar lines on the way. */
      const moveTo = (t, lineAtT) => {
        while (nextLine < lines.length && (lines[nextLine] < t - 1e-9 || (lineAtT && lines[nextLine] < t + 1e-9))) {
          const line = lines[nextLine++];
          if (line < cursor - 1e-9) continue; // a long note lasts over this bar line
          for (const gap of fill(line - cursor)) tickables.push(new GhostNote({ duration: gap }));
          tickables.push(new BarNote());
          closeGroup(); // beams never cross a bar line
          cursor = line;
        }
        for (const gap of fill(t - cursor)) tickables.push(new GhostNote({ duration: gap }));
        cursor = Math.max(cursor, t);
      };
      let time = 0;
      part.events.forEach((event, index) => {
        const start = time;
        time += beatsOf(event);
        if (start < row.from - 1e-9 || start >= row.to - 1e-9) return;
        const before = cursor;
        moveTo(start, true);
        const note = makeNote(event, part.clef);
        if (selected && selected.part === p && selected.index === index) {
          note.setStyle({ fillStyle: SELECTED, strokeStyle: SELECTED });
        }
        tickables.push(note);
        targets.push({ note, part: p, index, row: r, start });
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
      });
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
    const stepsInRow = steps.filter((s) => s.time >= row.from - 1e-9 && s.time < row.to - 1e-9).length;
    const wanted = stepsInRow * STEP_WIDTH + lines.length * BAR_WIDTH;
    formatter.format(vfVoices.map((v) => v.voice), Math.min(width - startX - 30, last ? wanted : Infinity));
    for (const { voice, stave } of vfVoices) voice.draw(ctx, stave);
    for (const beam of beams) beam.setContext(ctx).draw();
  });

  if (toCanvas) return { setPlaying() {} };
  const svg = element.querySelector("svg");
  // VexFlow also sets the size on the box itself; the box must keep following
  // the page width, so take that off again.
  element.style.width = "";
  element.style.height = "";
  element.scrollTop = scroll;
  if (onAdd) addNotesByTapping(svg);

  // The notes that sound at each moment, to light them up while playing.
  const byTime = new Map();
  for (const { note, start } of targets) {
    const el = note.getSVGElement();
    if (el) byTime.set(start, [...(byTime.get(start) ?? []), el]);
  }
  let lit = [];
  function setPlaying(index) {
    for (const el of lit) el.classList.remove("playing");
    lit = byTime.get(steps[index]?.time) ?? [];
    for (const el of lit) el.classList.add("playing");
  }
  setPlaying(highlight);

  // Invisible boxes over the notes make them easy to tap, even on a phone.
  if (onSelect) {
    for (const { note, part, index } of targets) {
      const box = note.getBoundingBox();
      const stave = note.getStave();
      const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      rect.setAttribute("x", box.getX() - 8);
      rect.setAttribute("y", stave.getYForLine(0) - 30);
      rect.setAttribute("width", box.getW() + 16);
      rect.setAttribute("height", stave.getYForLine(4) - stave.getYForLine(0) + 60);
      rect.setAttribute("class", "note-target");
      rect.setAttribute("fill", "transparent");
      rect.setAttribute("stroke", "none");
      rect.dataset.part = part;
      rect.dataset.index = index;
      rect.addEventListener("click", () => onSelect(part, index));
      svg.appendChild(rect);
    }
  }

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
      ghost.querySelector("text").textContent = prettyName(spot.note, false);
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
      onAdd(spot.part, index, spot.note);
    });
  }

  return { setPlaying };

  function makeNote(event, clef) {
    const duration = baseDuration(event.duration);
    const dots = isDotted(event.duration) ? 1 : 0;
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
    notes.forEach((n, i) => n.accidental && note.addModifier(new Accidental(n.accidental), i));
    if (showNames) {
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
 * Each row: { from, to } in beats, and firstBar, the number of the bar it starts with.
 */
function splitIntoRows(song, steps, fits) {
  const bars = barStarts(song);
  const rows = [];
  let current = null;
  bars.forEach((from, i) => {
    const to = bars[i + 1] ?? Infinity;
    const inBar = steps.filter((s) => s.time >= from - 1e-9 && s.time < to - 1e-9);
    const n = Math.max(1, inBar.length);
    if (current && current.count + n <= fits) {
      current.count += n;
      return;
    }
    for (let k = 0; k < n; k += fits) {
      current = { from: k ? inBar[k].time : from, count: Math.min(fits, n - k), firstBar: k ? null : i + 1 };
      rows.push(current);
    }
  });
  rows.forEach((row, r) => (row.to = rows[r + 1]?.from ?? Infinity));
  return rows;
}
