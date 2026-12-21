// Unit tests for web/js/songs.js — run with:  cd dev && npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { SONGS, parseEvents, songFromText, songToText, parseTime } from "../../web/js/songs.js";
import { partLength, barStarts, beatsOf, clicks } from "../../web/js/song.js";
import { songToMidi } from "../../web/js/midi.js";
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

test("every sample song fits its time signature: no note lasts over a bar line", () => {
  for (const song of SONGS) {
    const parsed = songFromText(song);
    const bars = barStarts(parsed);
    for (const part of parsed.parts) {
      let time = 0;
      for (const event of part.events) {
        const end = time + beatsOf(event);
        const crossed = bars.find((b) => b > time + 1e-9 && b < end - 1e-9);
        assert.equal(crossed, undefined, `${song.title}: a note from beat ${time} to ${end} crosses the bar line at ${crossed}`);
        time = end;
      }
    }
  }
});

test("time signatures, bars and metronome clicks", () => {
  assert.deepEqual(parseTime("6/8"), { beats: 6, unit: 8 });
  assert.throws(() => parseTime("4/5"));
  const birthday = songFromText(SONGS.find((s) => s.id === "happy-birthday"));
  assert.deepEqual(barStarts(birthday).slice(0, 4), [0, 1, 4, 7]); // a one-beat pickup, then bars of 3
  // The clicks of the first bars: the pickup is the third beat, the next bar starts loud.
  assert.deepEqual(clicks(birthday, 0, 4).map((c) => `${c.time}${c.accent ? "!" : ""}`), ["0", "1!", "2", "3"]);
});

test("a song written as text and read back is the same song", () => {
  for (const song of SONGS) {
    const parsed = songFromText(song);
    assert.deepEqual(songFromText(songToText(parsed)), parsed, song.title);
  }
});

test("a MIDI file has a header, a tempo track and one track per hand", () => {
  const song = songFromText(SONGS.find((s) => s.id === "ode-to-joy"));
  const bytes = songToMidi(song, 120);
  const text = String.fromCharCode(...bytes);
  assert.equal(text.slice(0, 4), "MThd");
  assert.equal(bytes[11], 3); // tracks: tempo + two hands
  assert.equal(text.split("MTrk").length - 1, 3);
  // The first note of the right hand, E4 (64), starts at once on channel 1.
  assert.ok(text.includes(String.fromCharCode(0, 0x90, 64, 80)));
  // 120 BPM is 500000 microseconds per beat.
  assert.ok(text.includes(String.fromCharCode(0xff, 0x51, 3, 0x07, 0xa1, 0x20)));
});
