// Unit tests for web/js/listen.js — from sound to notes. Run with:  cd dev && npm test
// The "recordings" are made up here: tones with overtones, a little vibrato and noise,
// like a voice or a whistle, so the tests need no sound files.
import { test } from "node:test";
import assert from "node:assert/strict";
import { transcribe, guessTempo, keyFor, pitchTrack } from "../../web/js/listen.js";

const RATE = 44100;
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const MIDI = { C3: 48, G3: 55, A3: 57, C4: 60, D4: 62, E4: 64, F4: 65, "F#4": 66, G4: 67, A4: 69, B4: 71, C5: 72, D5: 74 };

/**
 * A made-up recording: [[note name or "R", beats], ...] at `bpm`. Each note fades in and out
 * (with a short gap after it, like a breath or a new syllable), with overtones and vibrato.
 */
function recording(tune, bpm, { noise = 0.01, vibrato = 0.15, cents = 0, sampleRate = RATE, gap = 0.04 } = {}) {
  const beat = 60 / bpm;
  const total = tune.reduce((sum, [, beats]) => sum + beats * beat, 0) + 0.5;
  const out = new Float32Array(Math.ceil(total * sampleRate));
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let t = 0.2;
  for (const [name, beats] of tune) {
    const seconds = beats * beat;
    if (name !== "R") {
      const f = hz(MIDI[name] + cents / 100);
      const start = Math.round(t * sampleRate), length = Math.round((seconds - gap) * sampleRate);
      let phase = 0;
      for (let i = 0; i < length; i++) {
        const time = i / sampleRate;
        const envelope = Math.min(1, time / 0.02, (length - i) / sampleRate / 0.03); // fade in and out
        phase += (2 * Math.PI * f * (1 + (vibrato / 100) * Math.sin(2 * Math.PI * 5.5 * time) * 0.5)) / sampleRate;
        out[start + i] += 0.3 * envelope * (Math.sin(phase) + 0.5 * Math.sin(2 * phase) + 0.25 * Math.sin(3 * phase));
      }
    }
    t += seconds;
  }
  for (let i = 0; i < out.length; i++) out[i] += (random() - 0.5) * 2 * noise;
  return out;
}

/** The song's notes as text: "C4/q D4/8 R/q". */
const text = (song) =>
  song.parts[0].events.map((e) => `${e.notes.map((n) => n.letter + n.accidental + n.octave).join("+") || "R"}/${e.duration}`).join(" ");

test("a pure tone is heard at its pitch", () => {
  const { frames } = pitchTrack(recording([["A4", 4]], 120, { noise: 0, vibrato: 0 }), RATE);
  const heard = frames.filter((f) => f.hz).map((f) => f.hz);
  const middle = heard[Math.floor(heard.length / 2)];
  assert.ok(Math.abs(middle - 440) < 3, `heard ${middle} Hz`);
});

test("a hummed melody becomes notes with their lengths", () => {
  const tune = [["C4", 1], ["D4", 1], ["E4", 1], ["F4", 1], ["G4", 2], ["E4", 2], ["C4", 4]];
  const { song, bpm } = transcribe(recording(tune, 100), RATE);
  assert.ok(Math.abs(bpm - 100) <= 3, `tempo ${bpm}`);
  assert.equal(text(song), "C4/q D4/q E4/q F4/q G4/h E4/h C4/w");
});

test("eighth notes, a dotted note and a rest", () => {
  const tune = [["G4", 1.5], ["A4", 0.5], ["G4", 1], ["R", 1], ["E4", 0.5], ["F4", 0.5], ["G4", 1], ["C5", 2]];
  const { song } = transcribe(recording(tune, 90), RATE, { bpm: 90 });
  assert.equal(text(song), "G4/q. A4/8 G4/q R/q E4/8 F4/8 G4/q C5/h");
});

test("the same note twice is two notes", () => {
  const tune = [["E4", 1], ["E4", 1], ["E4", 2], ["D4", 1], ["D4", 1], ["C4", 2]];
  const { song } = transcribe(recording(tune, 100), RATE, { bpm: 100 });
  assert.equal(text(song), "E4/q E4/q E4/h D4/q D4/q C4/h");
});

test("a slightly flat singer, a low voice and another recording rate", () => {
  const tune = [["C3", 1], ["G3", 1], ["A3", 1], ["G3", 1], ["C3", 4]];
  const { song } = transcribe(recording(tune, 80, { cents: -30, sampleRate: 48000 }), 48000, { bpm: 80 });
  assert.equal(text(song), "C3/q G3/q A3/q G3/q C3/w");
  assert.equal(song.parts[0].clef, "bass");
});

test("sharps are written in the key that fits: F# in G major", () => {
  const tune = [["G4", 1], ["A4", 1], ["B4", 1], ["C5", 1], ["D5", 1], ["F#4", 1], ["G4", 2]];
  const { song } = transcribe(recording(tune, 100), RATE, { bpm: 100 });
  assert.equal(song.key, "G");
  assert.equal(text(song), "G4/q A4/q B4/q C5/q D5/q F#4/q G4/h");
});

test("tempo and key guesses", () => {
  const notes = [0, 0.6, 1.2, 1.8, 2.4].map((start, i) => ({ start, end: start + 0.5, midi: 60 + i }));
  assert.equal(guessTempo(notes), 100);
  assert.equal(guessTempo(notes.map((n) => ({ ...n, start: n.start * 2 }))), 100); // slow quarters: twice as fast, not 50
  assert.equal(keyFor([60, 62, 64, 65, 67]), "C");
  assert.equal(keyFor([62, 64, 66, 67, 69, 71, 73]), "D");
  assert.equal(keyFor([65, 67, 69, 70, 72]), "F");
  assert.equal(keyFor([]), "C");
});

test("silence and noise give no notes", () => {
  const { song } = transcribe(new Float32Array(RATE), RATE);
  assert.equal(song.parts[0].events.length, 0);
  const noise = new Float32Array(RATE).map(() => Math.random() * 0.2 - 0.1);
  assert.ok(transcribe(noise, RATE).song.parts[0].events.length <= 1);
});
