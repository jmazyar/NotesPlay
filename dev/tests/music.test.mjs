// Unit tests for web/js/music.js — run with:  cd dev && npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildScale, stepPattern, toMidi, fromMidi, frequency, parseNote, detectScales, spellMidi, prettyName, SCALES,
  DURATIONS, baseDuration, isDotted, withDot,
} from "../../web/js/music.js";

const names = (notes) => notes.map((n) => `${n.letter}${n.accidental}${n.octave}`).join(" ");

test("MIDI numbers and frequencies", () => {
  assert.equal(toMidi(parseNote("C4")), 60);
  assert.equal(toMidi(parseNote("A4")), 69);
  assert.equal(toMidi(parseNote("Cb5")), 71);
  assert.equal(frequency(parseNote("A4")), 440);
  assert.equal(frequency(parseNote("A3")), 220); // the "octave down" example
  assert.equal(frequency(parseNote("A4"), 432), 432);
  assert.equal(names([fromMidi(61)]), "C#4");
});

test("scales are spelled with one letter per step", () => {
  assert.equal(names(buildScale("C", "major")), "C4 D4 E4 F4 G4 A4 B4 C5");
  assert.equal(names(buildScale("F", "major")), "F4 G4 A4 Bb4 C5 D5 E5 F5");
  assert.equal(names(buildScale("D", "major")), "D4 E4 F#4 G4 A4 B4 C#5 D5");
  assert.equal(names(buildScale("C", "naturalMinor")), "C4 D4 Eb4 F4 G4 Ab4 Bb4 C5");
  assert.equal(names(buildScale("C", "harmonicMinor")), "C4 D4 Eb4 F4 G4 Ab4 B4 C5");
  assert.equal(names(buildScale("C", "melodicMinor")), "C4 D4 Eb4 F4 G4 A4 B4 C5");
  assert.equal(names(buildScale("C", "majorPentatonic")), "C4 D4 E4 G4 A4 C5");
  assert.equal(names(buildScale("C", "minorPentatonic")), "C4 Eb4 F4 G4 Bb4 C5");
  assert.equal(names(buildScale("C", "blues")), "C4 Eb4 F4 Gb4 G4 Bb4 C5");
  assert.equal(buildScale("C", "chromatic").length, 13);
});

test("step patterns match the scale table", () => {
  assert.equal(stepPattern("major"), "W–W–H–W–W–W–H");
  assert.equal(stepPattern("naturalMinor"), "W–H–W–W–H–W–W");
  assert.equal(stepPattern("harmonicMinor"), "W–H–W–W–H–3H–H");
  assert.equal(stepPattern("melodicMinor"), "W–H–W–W–W–W–H");
  assert.equal(stepPattern("majorPentatonic"), "W–W–3H–W–3H");
  assert.equal(stepPattern("minorPentatonic"), "3H–W–W–3H–W");
  assert.equal(stepPattern("chromatic"), Array(12).fill("H").join("–"));
});

test("the 7 modes use the notes of a major scale", () => {
  const cMajor = new Set(buildScale("C", "major").map((n) => toMidi(n) % 12));
  const modes = { dorian: "D", phrygian: "E", lydian: "F", mixolydian: "G", naturalMinor: "A", locrian: "B" };
  for (const [mode, root] of Object.entries(modes)) {
    const pcs = buildScale(root, mode).map((n) => toMidi(n) % 12);
    assert.ok(pcs.every((pc) => cMajor.has(pc)), `${root} ${mode}`);
  }
});

test("every scale starts and ends on its root", () => {
  for (const key of Object.keys(SCALES)) {
    const notes = buildScale("Eb", key);
    assert.equal(toMidi(notes.at(-1)) - toMidi(notes[0]), 12, key);
  }
});

test("scale detection", () => {
  assert.equal(detectScales(buildScale("G", "major"))[0].name, "G Major (Ionian)");
  assert.equal(detectScales(buildScale("A", "minorPentatonic"))[0].name, "A Minor Pentatonic");
  assert.equal(detectScales(buildScale("E", "harmonicMinor"))[0].name, "E Harmonic Minor");
  assert.deepEqual(detectScales([parseNote("C4")]), []);
});

test("black keys are spelled to fit the chosen scale", () => {
  assert.equal(prettyName(spellMidi(70, buildScale("F", "major"))), "B♭4");
  assert.equal(prettyName(spellMidi(58, buildScale("F", "major"))), "B♭3");
  assert.equal(prettyName(spellMidi(70, buildScale("C", "major"))), "A♯4");
});

test("a dot makes a note one and a half times as long", () => {
  for (const d of ["w", "h", "q", "8"]) assert.equal(DURATIONS[`${d}.`].beats, DURATIONS[d].beats * 1.5);
  assert.equal(DURATIONS["h."].beats, 3);
  assert.equal(baseDuration("q."), "q");
  assert.equal(isDotted("q."), true);
  assert.equal(isDotted("q"), false);
  assert.equal(withDot("h", true), "h.");
  assert.equal(withDot("h.", false), "h");
  assert.equal(withDot("h.", true), "h.");
});
