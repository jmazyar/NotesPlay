// staff.js — draws notes on a music staff with VexFlow (vendor/vexflow.js → global `VexFlow`).
import { prettyName, toMidi } from "./music.js";

const NOTE_WIDTH = 52; // pixels per note, roughly
const ROW_HEIGHT = 130; // pixels per staff line row (room for ledger lines and labels)

/**
 * Draw events on a staff inside `element`.
 *   events: array of chords; each chord is an array of notes (a single note = [note])
 *   options.clef: "treble" or "bass"
 *   options.highlight: index of the event to colour (the one playing now)
 *   options.showNames: write the note names under the staff
 */
export function drawStaff(element, events, { clef = "treble", highlight = -1, showNames = true } = {}) {
  const { Renderer, Stave, StaveNote, Accidental, Annotation, Formatter } = VexFlow;
  element.innerHTML = "";

  const width = Math.max(320, element.clientWidth || 600);
  const clefSpace = 70;
  const perRow = Math.max(1, Math.floor((width - clefSpace - 20) / NOTE_WIDTH));
  const rows = [];
  for (let i = 0; i < Math.max(events.length, 1); i += perRow) rows.push(events.slice(i, i + perRow));

  const renderer = new Renderer(element, Renderer.Backends.SVG);
  renderer.resize(width, rows.length * ROW_HEIGHT + 10);
  const ctx = renderer.getContext();

  let eventIndex = 0;
  rows.forEach((row, r) => {
    const stave = new Stave(0, 10 + r * ROW_HEIGHT, width - 1);
    stave.addClef(clef).setContext(ctx).draw();
    if (row.length === 0) return;

    const staveNotes = row.map((chord) => {
      const sorted = [...chord].sort((a, b) => toMidi(a) - toMidi(b)); // VexFlow wants low → high
      const note = new StaveNote({
        clef,
        keys: sorted.map((n) => `${n.letter.toLowerCase()}${n.accidental}/${n.octave}`),
        duration: sorted[0].duration,
        autoStem: true,
      });
      sorted.forEach((n, i) => {
        if (n.accidental) note.addModifier(new Accidental(n.accidental), i);
      });
      if (showNames) {
        const label = sorted.map((n) => prettyName(n, false)).join("/");
        note.addModifier(new Annotation(label).setVerticalJustification(Annotation.VerticalJustify.BOTTOM), 0);
      }
      if (eventIndex === highlight) {
        note.setStyle({ fillStyle: "#2563eb", strokeStyle: "#2563eb" });
      }
      eventIndex++;
      return note;
    });

    Formatter.FormatAndDraw(ctx, stave, staveNotes);
  });
}
