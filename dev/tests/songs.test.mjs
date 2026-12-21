// Unit tests for web/js/songs.js — run with:  cd dev && npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { SONGS, parseEvents, songFromText } from "../../web/js/songs.js";
import { partLength } from "../../web/js/song.js";
import { toMidi } from "../../web/js/music.js";

test("song text is read into notes, chords and rests", () => {
  const events = parseEvents("C4/h E4+G4 R/q F#3/8");
  assert.deepEqual(
    events.map((e) => `${e.notes.map((n) => n.letter + n.accidental + n.octave).join("+") || "R"}/${e.duration}`),
    ["C4/h", "E4+G4/h", "R/q", "F#3/8"]
  );
  assert.deepEqual(parseEvents("G4/q. A4/8 B4/h.").map((e) => e.duration), ["q.", "8", "h."]);
  assert.throws(() => parseEvents("C4/x"), /Unknown note length/);
});

test("every sample song can be read, and its hands are equally long", () => {
  const ids = new Set();
  for (const song of SONGS) {
    assert.ok(!ids.has(song.id), `${song.id} is listed twice`);
    ids.add(song.id);
    const { parts } = songFromText(song);
    assert.ok(parts.length >= 1 && parts.every((p) => p.events.length > 0), song.title);
    const lengths = parts.map(partLength);
    assert.ok(lengths.every((l) => l === lengths[0]), `${song.title}: hands last ${lengths.join(" and ")} beats`);
    // Every note fits on the app's piano (C2 … C7), so the piano sound has it.
    for (const p of parts) for (const e of p.events) for (const n of e.notes) {
      assert.ok(toMidi(n) >= 36 && toMidi(n) <= 96, `${song.title}: ${n.letter}${n.octave}`);
    }
  }
});
