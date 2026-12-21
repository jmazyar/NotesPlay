// Unit tests for web/js/songs.js — run with:  cd dev && npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { SONGS, parseEvents, songFromText, songToText, parseTime } from "../../web/js/songs.js";
import { partLength, barStarts, beatsOf, clicks, lengthsFor, transposeSong } from "../../web/js/song.js";
import { songToMidi } from "../../web/js/midi.js";
import { toMidi, keyAccidentals, spellInKey, transposeKey, KEYS, keyLabel } from "../../web/js/music.js";

const name = (n) => `${n.letter}${n.accidental}${n.octave}`;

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

test("an empty hand, or odd values from a link, can still be read", () => {
  assert.deepEqual(parseEvents("   "), []);
  const song = { parts: [{ clef: "treble", events: [] }, { clef: "bass", events: [] }] };
  assert.deepEqual(songFromText(songToText(song)).parts, song.parts);
  const odd = songFromText({ time: "3/4", pickup: 7, parts: [{ clef: "alto", notes: "C4" }] });
  assert.equal(odd.parts[0].clef, "treble");
  assert.equal(odd.pickup, undefined); // a pickup is shorter than a bar
  assert.throws(() => parseEvents("C4/constructor"), /Unknown note length/);
});

test("metronome clicks never start before `from`", () => {
  const song = { parts: [], time: { beats: 4, unit: 4 } };
  assert.deepEqual(clicks(song, 0.5, 3).map((c) => c.time), [1, 2]);
  const sixEight = { parts: [], time: { beats: 6, unit: 8 }, pickup: 0.5 };
  assert.deepEqual(clicks(sixEight, 0, 4).map((c) => `${c.time}${c.accent ? "!" : ""}`), ["0.5!", "2", "3.5!"]);
  assert.deepEqual(clicks(sixEight, -2.5, 0.5).map((c) => c.time), [-2.5, -1]); // a count-in
});

test("note lengths that fill a number of beats", () => {
  assert.deepEqual(lengthsFor(3), ["h."]);
  assert.deepEqual(lengthsFor(4), ["w"]);
  assert.deepEqual(lengthsFor(2.5), ["h", "8"]);
  assert.deepEqual(lengthsFor(1.75), ["q.", "16"]);
  assert.deepEqual(lengthsFor(7), ["w.", "q"]);
  assert.deepEqual(lengthsFor(0), []);
  assert.deepEqual(lengthsFor(0.125), []); // shorter than any length: nothing
});

test("key signatures: their sharps and flats, and how notes are spelled", () => {
  assert.deepEqual(keyAccidentals("D"), { F: "#", C: "#" });
  assert.deepEqual(keyAccidentals("C"), {});
  assert.deepEqual(keyAccidentals("Cb"), { B: "b", E: "b", A: "b", D: "b", G: "b", C: "b", F: "b" });
  assert.deepEqual(keyAccidentals("nonsense"), {});
  for (const key of Object.keys(KEYS)) assert.equal(Object.keys(keyAccidentals(key)).length, Math.abs(KEYS[key]), key);
  assert.equal(keyLabel("D"), "D major / B minor (2 ♯)");
  assert.equal(keyLabel("Eb"), "E♭ major / C minor (3 ♭)");
  assert.equal(name(spellInKey(70, "F")), "Bb4"); // B♭ in F major, not A♯
  assert.equal(name(spellInKey(70, "C")), "A#4"); // no flats in C: sharps
  assert.equal(name(spellInKey(61, "Bb")), "Db4"); // not in B♭ major, but a key with flats
  assert.equal(name(spellInKey(59, "Gb")), "Cb4"); // C♭ in G♭ major, with the octave of C♭4
  assert.equal(name(spellInKey(72, "C#")), "B#4");
  assert.equal(name(spellInKey(65, "F#")), "E#4");
  assert.equal(spellInKey(60, "G").duration, undefined);
});

test("keys move with the notes", () => {
  assert.equal(transposeKey("C", 2), "D");
  assert.equal(transposeKey("C", -1), "B");
  assert.equal(transposeKey("F", -6), "B");
  assert.equal(transposeKey("Bb", 1), "B");
  assert.equal(transposeKey("Gb", 1), "G");
  assert.equal(transposeKey("C#", 12), "C#"); // an octave keeps the key as written
  assert.equal(transposeKey("Cb", -12), "Cb");
});

test("a song moves up or down, in its new key", () => {
  const song = songFromText({ time: "4/4", key: "F", parts: [{ clef: "treble", notes: "F4/q Bb4 R/q C5+E5" }] });
  const up = transposeSong(song, 2); // F major → G major
  assert.equal(up.key, "G");
  assert.deepEqual(up.parts[0].events.map((e) => e.notes.map(name).join("+") || "R"), ["G4", "C5", "R", "D5+F#5"]);
  assert.deepEqual(up.parts[0].events.map((e) => e.duration), ["q", "q", "q", "q"]);
  const down = transposeSong(song, -5); // F major → C major: no key signature
  assert.equal(down.key, undefined);
  assert.deepEqual(down.parts[0].events.map((e) => e.notes.map(name).join("+") || "R"), ["C4", "F4", "R", "G4+B4"]);
  assert.equal(song.parts[0].events[0].notes[0].letter, "F"); // the song itself is unchanged
  // An octave keeps every note as it is written, also outside the key.
  const sharp = songFromText({ time: "4/4", key: "C#", parts: [{ clef: "treble", notes: "C#4 Bb4 E#4" }] });
  const octave = transposeSong(sharp, 12);
  assert.equal(octave.key, "C#");
  assert.deepEqual(octave.parts[0].events.map((e) => name(e.notes[0])), ["C#5", "Bb5", "E#5"]);
  // Every key, a half step at a time: always 12 different keys, and back where it started.
  let moving = song;
  for (let i = 0; i < 12; i++) moving = transposeSong(moving, 1);
  assert.equal(moving.key, "F");
  assert.deepEqual(moving.parts[0].events.map((e) => e.notes.map(toMidi)), song.parts[0].events.map((e) => e.notes.map((n) => toMidi(n) + 12)));
});

test("a MIDI file of a 6/8 song clicks on dotted quarters", () => {
  const song = songFromText(SONGS.find((s) => s.id === "row-your-boat"));
  const text = String.fromCharCode(...songToMidi(song));
  assert.ok(text.includes(String.fromCharCode(0xff, 0x58, 4, 6, 3, 36, 8)));
});
