// staff.js — draws a song on music staves with VexFlow (vendor/vexflow.js → global `VexFlow`).
// Two or more parts are drawn as a "grand staff": one staff above the other,
// joined by a brace, with notes that sound together drawn above each other.
import { LETTERS, prettyName, baseDuration, isDotted } from "./music.js";
import { timeline, beatsOf, sortChord } from "./song.js";

const STEP_WIDTH = 50; // pixels per moment in time, roughly
const STAFF_GAP = 110; // pixels between the staves of a grand staff
const ROW_GAP = 130; // extra pixels per row of staves (room for ledger lines and names)
const PLAYING = "#2b7bbb"; // sky blue
const SELECTED = "#e07a2c"; // warm orange

/**
 * Draw `song` inside `element`.
 *   options.highlight: index in the song's timeline that is playing now (or -1)
 *   options.selected:  { part, index } of the selected event (or null)
 *   options.showNames: write the note names under the notes
 *   options.onSelect(part, index): called when a note is clicked or tapped
 *   options.onAdd(part, index, note): called when an empty spot is tapped; the new
 *                     note belongs at `index` of the part (where it was tapped)
 */
export function drawStaff(element, song, { highlight = -1, selected = null, showNames = true, onSelect, onAdd } = {}) {
  const { Renderer, Stave, StaveNote, GhostNote, Accidental, Annotation, Formatter, Voice, StaveConnector, Dot } = VexFlow;
  const scroll = element.scrollTop; // redrawing must not jump back to the top
  element.innerHTML = "";

  const steps = timeline(song);
  const playingTime = steps[highlight]?.time;
  const width = Math.max(320, element.clientWidth || 600); // the inside of the box
  const parts = song.parts;
  const clefSpace = 70;
  const fits = Math.max(1, Math.floor((width - clefSpace - 20) / STEP_WIDTH));
  // Share the notes evenly between the rows (6 notes in rows of 5 → 3 + 3, not 5 + 1).
  const perRow = Math.ceil(steps.length / Math.max(1, Math.ceil(steps.length / fits))) || fits;

  // Split the timeline into rows that fit the width.
  const rows = [];
  for (let i = 0; i < Math.max(steps.length, 1); i += perRow) {
    rows.push({ from: steps[i]?.time ?? 0, to: steps[i + perRow]?.time ?? Infinity });
  }
  const rowHeight = (parts.length - 1) * STAFF_GAP + ROW_GAP;

  const renderer = new Renderer(element, Renderer.Backends.SVG);
  renderer.resize(width, rows.length * rowHeight + 20);
  const ctx = renderer.getContext();
  const targets = []; // clickable notes: { note, part, index, row }
  const placed = []; // every stave drawn: { stave, part, row }

  rows.forEach((row, r) => {
    const top = 10 + r * rowHeight;
    const staves = parts.map((part, p) => {
      const stave = new Stave(parts.length > 1 ? 20 : 0, top + p * STAFF_GAP, width - (parts.length > 1 ? 21 : 1));
      return stave.addClef(part.clef).setContext(ctx);
    });
    // All staves start their notes at the same x, so notes line up in time.
    const startX = Math.max(...staves.map((s) => s.getNoteStartX()));
    staves.forEach((s) => s.setNoteStartX(startX).draw());
    staves.forEach((stave, p) => placed.push({ stave, part: p, row: r }));
    if (parts.length > 1) {
      new StaveConnector(staves[0], staves.at(-1)).setType("brace").setContext(ctx).draw();
      new StaveConnector(staves[0], staves.at(-1)).setType("singleLeft").setContext(ctx).draw();
    }

    // Build one voice per part with the events that start in this row.
    // Gaps (a part that is silent while another plays) are filled with invisible notes.
    const voices = parts.map((part, p) => {
      const tickables = [];
      let time = 0, cursor = row.from;
      part.events.forEach((event, index) => {
        const start = time;
        time += beatsOf(event);
        if (start < row.from || start >= row.to) return;
        for (const gap of fill(start - cursor)) tickables.push(new GhostNote({ duration: gap }));
        const note = makeNote(event, part.clef);
        const isPlaying = start === playingTime;
        const isSelected = selected && selected.part === p && selected.index === index;
        if (isPlaying || isSelected) {
          const color = isSelected ? SELECTED : PLAYING;
          note.setStyle({ fillStyle: color, strokeStyle: color });
          if (isPlaying) note.addClass("playing"); // so the page can scroll it into view
        }
        tickables.push(note);
        targets.push({ note, part: p, index, row: r });
        cursor = time;
      });
      return { tickables, end: cursor, stave: staves[p] };
    });
    // Voices must be equally long to be formatted together.
    const end = Math.max(...voices.map((v) => v.end));
    for (const v of voices) for (const gap of fill(end - v.end)) v.tickables.push(new GhostNote({ duration: gap }));

    const vfVoices = voices.filter((v) => v.tickables.length).map((v) => {
      const voice = new Voice().setMode(Voice.Mode.SOFT).addTickables(v.tickables);
      return { voice, stave: v.stave };
    });
    if (vfVoices.length === 0) return;
    const formatter = new Formatter();
    for (const { voice } of vfVoices) formatter.joinVoices([voice]);
    // A full row uses the whole width; a short row keeps its notes close together.
    const stepsInRow = steps.filter((s) => s.time >= row.from && s.time < row.to).length;
    formatter.format(vfVoices.map((v) => v.voice), Math.min(width - startX - 30, stepsInRow * STEP_WIDTH));
    for (const { voice, stave } of vfVoices) voice.draw(ctx, stave);
  });

  const svg = element.querySelector("svg");
  // VexFlow also sets the size on the box itself; the box must keep following
  // the page width, so take that off again.
  element.style.width = "";
  element.style.height = "";
  element.scrollTop = scroll;
  if (onAdd) addNotesByTapping(svg);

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

/** The note on a line or space of the staff: step 0 is the bottom line (E4 in treble, G2 in bass). */
function noteForStep(step, clef) {
  const bottom = clef === "bass" ? 2 * 7 + 4 : 4 * 7 + 2; // G2 or E4, counted in white keys from C0
  const d = bottom + step;
  return { letter: LETTERS[((d % 7) + 7) % 7], accidental: "", octave: Math.floor(d / 7) };
}

/** Invisible note lengths that fill `beats` beats. */
function fill(beats) {
  const out = [];
  for (const [d, b] of [["w", 4], ["h", 2], ["q", 1], ["8", 0.5], ["16", 0.25]]) {
    while (beats >= b - 1e-9) {
      out.push(d);
      beats -= b;
    }
  }
  return out;
}
