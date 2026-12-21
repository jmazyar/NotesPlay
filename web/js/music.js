// music.js — the "brain" of the app: notes, scales and a little music theory.
// No browser code here, so it is easy to read and to test.
//
// A note in this app is a plain object:
//   { letter: "C", accidental: "#", octave: 4, duration: "q" }
// letter:     C D E F G A B
// accidental: "" (natural), "#" (sharp) or "b" (flat)
// octave:     4 is the octave that starts at middle C (C4)
// duration:   "w" whole, "h" half, "q" quarter, "8" eighth, "16" sixteenth; a "." after it
//             makes it a dotted note ("h." dotted half), see DURATIONS

export const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];

// Semitones from C for each letter (C=0, D=2, E=4, ...)
const LETTER_SEMITONES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

const ACCIDENTAL_SHIFT = { "": 0, "#": 1, "b": -1, "##": 2, "bb": -2 };

// Spelling used for black keys when no scale tells us better.
const SHARP_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

// Note lengths in beats (quarter notes). A dot after a note makes it one and a
// half times as long: a dotted half lasts 2 + 1 = 3 beats.
export const DURATIONS = {
  w: { label: "Whole", beats: 4 },
  h: { label: "Half", beats: 2 },
  q: { label: "Quarter", beats: 1 },
  "8": { label: "Eighth", beats: 0.5 },
  "16": { label: "Sixteenth", beats: 0.25 },
  "w.": { label: "Dotted whole", beats: 6 },
  "h.": { label: "Dotted half", beats: 3 },
  "q.": { label: "Dotted quarter", beats: 1.5 },
  "8.": { label: "Dotted eighth", beats: 0.75 },
  "16.": { label: "Dotted sixteenth", beats: 0.375 },
};

/** The length without its dot: "h." → "h". */
export const baseDuration = (duration) => duration.replace(".", "");
export const isDotted = (duration) => duration.endsWith(".");
/** Add or remove the dot: withDot("q", true) → "q.". */
export const withDot = (duration, dotted) => baseDuration(duration) + (dotted ? "." : "");

/** MIDI number of a note (C4 = 60, A4 = 69). */
export function toMidi(note) {
  return 12 * (note.octave + 1) + LETTER_SEMITONES[note.letter] + ACCIDENTAL_SHIFT[note.accidental];
}

/** Turn a MIDI number into a note, spelled with sharps. */
export function fromMidi(midi, duration = "q") {
  const name = SHARP_NAMES[((midi % 12) + 12) % 12];
  return {
    letter: name[0],
    accidental: name.slice(1),
    octave: Math.floor(midi / 12) - 1,
    duration,
  };
}

/** Frequency in Hz: f = A4 × 2^((midi − 69) / 12) — the formula from the visualizer. */
export function frequency(note, a4 = 440) {
  return a4 * Math.pow(2, (toMidi(note) - 69) / 12);
}

/** "C♯4" — nice to read on screen. */
export function prettyName(note, withOctave = true) {
  const acc = note.accidental.replace(/#/g, "♯").replace(/b/g, "♭");
  return `${note.letter}${acc}${withOctave ? note.octave : ""}`;
}

/** Parse "C#4", "Eb3" or "c4" into a note object. */
export function parseNote(text, duration = "q") {
  const m = /^([A-Ga-g])(##|bb|#|b)?(-?\d)$/.exec(text.trim());
  if (!m) throw new Error(`Cannot read note "${text}"`);
  return { letter: m[1].toUpperCase(), accidental: m[2] || "", octave: Number(m[3]), duration };
}

// ---------------------------------------------------------------------------
// Steps on the staff: lines and spaces, counted in white keys (C0 = 0, D0 = 1, …)
// ---------------------------------------------------------------------------

const BOTTOM_LINE = { treble: 4 * 7 + 2 /* E4 */, bass: 2 * 7 + 4 /* G2 */ };
const fromWhiteKey = (d) => ({ letter: LETTERS[((d % 7) + 7) % 7], accidental: "", octave: Math.floor(d / 7) });

/** The note on a line or space of the staff: step 0 is the bottom line (E4 in treble, G2 in bass). */
export function noteForStep(step, clef) {
  return fromWhiteKey(BOTTOM_LINE[clef] + step);
}

/** One step up (1) or down (−1) the staff: C → D → E … Sharps and flats are removed. */
export function moveStep(note, direction) {
  return { ...note, ...fromWhiteKey(note.octave * 7 + LETTERS.indexOf(note.letter) + direction) };
}

// ---------------------------------------------------------------------------
// Scales
// ---------------------------------------------------------------------------
// Each scale is written as scale degrees compared with the major scale.
// "b3" means "the 3rd, one half step lower". Writing scales this way lets us
// spell them correctly: F major gets B♭ (not A♯), because degree 4 of F is a B.

export const SCALES = {
  major:          { name: "Major (Ionian)",          degrees: ["1", "2", "3", "4", "5", "6", "7"] },
  naturalMinor:   { name: "Natural Minor (Aeolian)", degrees: ["1", "2", "b3", "4", "5", "b6", "b7"] },
  harmonicMinor:  { name: "Harmonic Minor",          degrees: ["1", "2", "b3", "4", "5", "b6", "7"] },
  melodicMinor:   { name: "Melodic Minor (asc.)",    degrees: ["1", "2", "b3", "4", "5", "6", "7"] },
  dorian:         { name: "Dorian",                  degrees: ["1", "2", "b3", "4", "5", "6", "b7"] },
  phrygian:       { name: "Phrygian",                degrees: ["1", "b2", "b3", "4", "5", "b6", "b7"] },
  lydian:         { name: "Lydian",                  degrees: ["1", "2", "3", "#4", "5", "6", "7"] },
  mixolydian:     { name: "Mixolydian",              degrees: ["1", "2", "3", "4", "5", "6", "b7"] },
  locrian:        { name: "Locrian",                 degrees: ["1", "b2", "b3", "4", "b5", "b6", "b7"] },
  majorPentatonic:{ name: "Major Pentatonic",        degrees: ["1", "2", "3", "5", "6"] },
  minorPentatonic:{ name: "Minor Pentatonic",        degrees: ["1", "b3", "4", "5", "b7"] },
  blues:          { name: "Blues",                   degrees: ["1", "b3", "4", "b5", "5", "b7"] },
  chromatic:      { name: "Chromatic",               degrees: ["1", "#1", "2", "#2", "3", "4", "#4", "5", "#5", "6", "#6", "7"] },
};

export const ROOTS = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];

const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11]; // semitones of degrees 1..7 in a major scale

/**
 * Build a scale, ascending from root (in the given octave) up to the root
 * one octave higher.  Example: buildScale("D", "major") → D E F# G A B C# D
 */
export function buildScale(root, scaleKey, octave = 4, duration = "q") {
  const rootNote = parseNote(`${root}${octave}`, duration);
  const rootMidi = toMidi(rootNote);
  const rootLetterIndex = LETTERS.indexOf(rootNote.letter);

  const notes = SCALES[scaleKey].degrees.map((degree) => {
    const m = /^(#|b)?(\d)$/.exec(degree);
    const shift = m[1] === "#" ? 1 : m[1] === "b" ? -1 : 0;
    const step = Number(m[2]) - 1; // 0..6
    const targetMidi = rootMidi + MAJOR_STEPS[step] + shift;

    // The letter is "root letter + step" (C → D → E ...); then fix the accidental.
    const letterIndex = rootLetterIndex + step;
    const letter = LETTERS[letterIndex % 7];
    const noteOctave = octave + Math.floor(letterIndex / 7);
    const naturalMidi = 12 * (noteOctave + 1) + LETTER_SEMITONES[letter];
    const accidental = accidentalFor(targetMidi - naturalMidi);
    return { letter, accidental, octave: noteOctave, duration };
  });

  notes.push({ ...rootNote, octave: octave + 1 }); // finish on the root an octave up
  return notes;
}

function accidentalFor(diff) {
  return { 0: "", 1: "#", [-1]: "b", 2: "##", [-2]: "bb" }[diff] ?? "";
}

/** The step pattern of a scale, e.g. "W–W–H–W–W–W–H". */
export function stepPattern(scaleKey) {
  const notes = buildScale("C", scaleKey);
  const parts = [];
  for (let i = 1; i < notes.length; i++) {
    const semis = toMidi(notes[i]) - toMidi(notes[i - 1]);
    parts.push(semis === 1 ? "H" : semis === 2 ? "W" : `${semis}H`);
  }
  return parts.join("–");
}

/** Pitch class: 0 = C, 1 = C#/Db, ... 11 = B */
export function pitchClass(note) {
  return ((toMidi(note) % 12) + 12) % 12;
}

/**
 * Spell a MIDI number using a scale's spelling when the note belongs to it
 * (so a black key in F major shows as B♭, not A♯). Otherwise use sharps.
 */
export function spellMidi(midi, scaleNotes, duration = "q", flats = false) {
  const pc = ((midi % 12) + 12) % 12;
  const match = scaleNotes?.find((n) => pitchClass(n) === pc);
  if (match) {
    // Same letter + accidental, octave chosen so the MIDI number matches.
    const base = { ...match, octave: 4, duration };
    base.octave += Math.round((midi - toMidi(base)) / 12);
    return base;
  }
  if (flats && SHARP_NAMES[pc].length > 1) {
    // Not in the scale, in a key with flats: B♭ rather than A♯.
    const up = fromMidi(midi + 1, duration);
    return { ...up, accidental: "b" };
  }
  return fromMidi(midi, duration);
}

// ---------------------------------------------------------------------------
// Keys and key signatures
// ---------------------------------------------------------------------------
// A key signature is written by its major key: "D" has 2 sharps (F♯ C♯), "Bb" 2 flats.
// (The minor key with the same signature, B minor or G minor, is written the same way.)

/** Sharps (more than 0) or flats (less than 0) of each key. */
export const KEYS = {
  C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, "F#": 6, "C#": 7,
  F: -1, Bb: -2, Eb: -3, Ab: -4, Db: -5, Gb: -6, Cb: -7,
};
const SHARP_ORDER = "FCGDAEB";
const FLAT_ORDER = "BEADGCF";

/** The letters a key signature changes: keyAccidentals("D") → { F: "#", C: "#" }. */
export function keyAccidentals(key = "C") {
  const count = KEYS[key] ?? 0;
  const letters = (count > 0 ? SHARP_ORDER : FLAT_ORDER).slice(0, Math.abs(count));
  return Object.fromEntries([...letters].map((l) => [l, count > 0 ? "#" : "b"]));
}

/** The key with this many sharps (+) or flats (−). */
export function keyWith(count) {
  return Object.keys(KEYS).find((k) => KEYS[k] === count) ?? "C";
}

/** "D major / B minor", for menus. */
export function keyLabel(key) {
  const minor = majorScaleOf(key)[5];
  const count = KEYS[key];
  const marks = count === 0 ? "no ♯ or ♭" : `${Math.abs(count)} ${count > 0 ? "♯" : "♭"}`;
  return `${prettyName({ letter: key[0], accidental: key.slice(1) }, false)} major / ${prettyName(minor, false)} minor (${marks})`;
}

/** A note on a white-key step, with the sharp or flat the key gives that letter. */
export function inKey(note, key) {
  return { ...note, accidental: keyAccidentals(key)[note.letter] ?? "" };
}

// The major scale of each key, built once: spellInKey runs for every note of a song moved to a new key.
const keyScales = new Map();
const majorScaleOf = (key) => keyScales.get(key) ?? keyScales.set(key, buildScale(key, "major")).get(key);

/** A MIDI number spelled the way the key wants it (no length). */
export function spellInKey(midi, key = "C") {
  const note = spellMidi(midi, majorScaleOf(key), "q", (KEYS[key] ?? 0) < 0);
  delete note.duration;
  return note;
}

// The usual name of the major key on each of the 12 notes (the one with fewer ♯ or ♭).
const KEY_ON = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];

/** The key `semitones` higher (or lower, when negative). Octaves keep the key as it is written (C♯ stays C♯). */
export function transposeKey(key, semitones) {
  if (semitones % 12 === 0) return key;
  return KEY_ON[(((pitchClass(parseNote(`${key}4`)) + semitones) % 12) + 12) % 12];
}

/**
 * Guess which scales contain all the given notes.
 * Returns the best matches first: melodies usually end (and often start) on
 * the root, and smaller scales (a tighter fit) beat bigger ones.
 */
export function detectScales(notes, limit = 3) {
  const pcs = new Set(notes.map(pitchClass));
  if (pcs.size < 3) return [];
  const firstPc = pitchClass(notes[0]);
  const lastPc = pitchClass(notes[notes.length - 1]);
  const results = [];

  for (const root of ROOTS) {
    for (const [key, scale] of Object.entries(SCALES)) {
      if (key === "chromatic") continue;
      const scaleNotes = buildScale(root, key);
      const scalePcs = new Set(scaleNotes.map(pitchClass));
      if (![...pcs].every((pc) => scalePcs.has(pc))) continue;
      const rootPc = pitchClass(scaleNotes[0]);
      let score = 0;
      if (rootPc === lastPc) score += 10;
      if (rootPc === firstPc) score += 5;
      score -= scalePcs.size - pcs.size; // fewer unused scale notes = better fit
      if (key === "major" || key === "naturalMinor") score += 0.5; // prefer common names
      results.push({ root, scaleKey: key, name: `${prettyName({ letter: root[0], accidental: root.slice(1) }, false)} ${scale.name}`, score });
    }
  }
  results.sort((a, b) => b.score - a.score);
  return results.slice(0, limit);
}
