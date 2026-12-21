// staff.js — draws a song on music staves with VexFlow (vendor/vexflow.js → global `VexFlow`).
// Two or more parts are drawn as a "grand staff": one staff above the other,
// joined by a brace, with notes that sound together drawn above each other.
import { prettyName } from "./music.js";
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
 */
export function drawStaff(element, song, { highlight = -1, selected = null, showNames = true, onSelect } = {}) {
  const { Renderer, Stave, StaveNote, GhostNote, Accidental, Annotation, Formatter, Voice, StaveConnector } = VexFlow;
  element.innerHTML = "";

  const steps = timeline(song);
  const playingTime = steps[highlight]?.time;
  const width = Math.max(320, element.clientWidth || 600);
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
  const targets = []; // clickable notes: { note, part, index }

  rows.forEach((row, r) => {
    const top = 10 + r * rowHeight;
    const staves = parts.map((part, p) => {
      const stave = new Stave(parts.length > 1 ? 20 : 0, top + p * STAFF_GAP, width - (parts.length > 1 ? 21 : 1));
      return stave.addClef(part.clef).setContext(ctx);
    });
    // All staves start their notes at the same x, so notes line up in time.
    const startX = Math.max(...staves.map((s) => s.getNoteStartX()));
    staves.forEach((s) => s.setNoteStartX(startX).draw());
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
        }
        tickables.push(note);
        targets.push({ note, part: p, index });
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

  // Invisible boxes over the notes make them easy to tap, even on a phone.
  if (onSelect) {
    const svg = element.querySelector("svg");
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

  function makeNote(event, clef) {
    if (event.notes.length === 0) {
      // A rest; "b/4" (or "d/3" in bass clef) puts it in the middle of the staff.
      return new StaveNote({ clef, keys: [clef === "bass" ? "d/3" : "b/4"], duration: `${event.duration}r` });
    }
    const notes = sortChord(event.notes);
    const note = new StaveNote({
      clef,
      keys: notes.map((n) => `${n.letter.toLowerCase()}${n.accidental}/${n.octave}`),
      duration: event.duration,
      autoStem: true,
    });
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
  for (const [d, b] of [["w", 4], ["h", 2], ["q", 1], ["8", 0.5]]) {
    while (beats >= b - 1e-9) {
      out.push(d);
      beats -= b;
    }
  }
  return out;
}
