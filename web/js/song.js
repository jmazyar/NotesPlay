// song.js — what is on the staff, and when each note sounds.
//
// A song has one or more parts (staves) that play at the same time, like the
// right and left hand of piano music:
//
//   song  = { parts: [ part, part, ... ], time, pickup, key }
//   part  = { clef: "treble" | "bass", events: [ event, event, ... ] }
//   event = { notes: [ note, ... ], duration: "w" | "h" | "q" | "8" | "16" }
//           (a "." after the duration makes it dotted: "q." lasts 1½ beats)
//
// An event with one note is a single note, with more notes a chord, and with
// no notes a rest (silence). The events of a part follow one after another.
//
// time is the time signature, { beats: 3, unit: 4 } for 3/4: three quarter notes in
// every bar (4/4 when missing). pickup is how many beats come before the first full
// bar, like the "Hap-py" before "birth-day" (0 when missing). key is the key signature,
// by its major key: "D" for two sharps (none, like C major, when missing).
import { DURATIONS, KEYS, toMidi, transposeKey, spellInKey } from "./music.js";

export const beatsOf = (event) => DURATIONS[event.duration].beats;

export function emptySong(clef = "treble", time) {
  return { parts: [{ clef, events: [] }], ...(time && { time }) };
}

export const TIME_SIGNATURES = ["2/4", "3/4", "4/4", "6/8"];

/** The time signature, { beats, unit }. */
export const timeOf = (song) => song.time ?? { beats: 4, unit: 4 };

/** How many beats (quarter notes) one bar lasts: 3 in 3/4, 3 in 6/8 (six eighths). */
export const barLength = (song) => (timeOf(song).beats * 4) / timeOf(song).unit;

/** The beat you count and the metronome clicks: a quarter, or a dotted quarter in 6/8. */
export const countLength = (song) => (timeOf(song).unit === 8 ? 1.5 : 4 / timeOf(song).unit);

/** When each bar starts, in beats: [0, pickup, pickup + one bar, …] until the song ends. */
export function barStarts(song) {
  const length = barLength(song);
  const end = Math.max(songLength(song), 1e-9);
  const starts = [0];
  for (let t = song.pickup || length; t < end - 1e-9; t += length) starts.push(t);
  return starts;
}

/** The metronome's clicks from `from` to `to` beats: { time, accent } (accent on the first beat of a bar). */
export function clicks(song, from, to) {
  const count = countLength(song), bar = barLength(song), pickup = song.pickup || 0;
  const out = [];
  // The first click at or after `from`: clicks fall on the pickup plus whole counts.
  for (let t = pickup - Math.floor((pickup - from) / count + 1e-9) * count; t < to - 1e-9; t += count) {
    const intoBar = (((t - pickup) % bar) + bar) % bar;
    out.push({ time: t, accent: intoBar < 1e-9 || bar - intoBar < 1e-9 });
  }
  return out;
}

/** A song with one part, from a list of notes (each note becomes one event). */
export function songFromNotes(notes, clef = "treble") {
  return { parts: [{ clef, events: notes.map((n) => ({ notes: [n], duration: n.duration ?? "q" })) }] };
}

/** How many beats (quarter notes) a part lasts. */
export function partLength(part) {
  return part.events.reduce((sum, e) => sum + beatsOf(e), 0);
}

export function songLength(song) {
  return Math.max(0, ...song.parts.map(partLength));
}

/** Every note in the song, rests left out. */
export function allNotes(song) {
  return song.parts.flatMap((p) => p.events.flatMap((e) => e.notes));
}

export function isEmpty(song) {
  return song.parts.every((p) => p.events.length === 0);
}

/**
 * The moments when something starts, in order. Each step lists the events
 * (from any part) that start then:
 *   [{ time: 0, items: [{ part: 0, index: 0, event }, { part: 1, index: 0, event }] }, ...]
 * time is counted in beats from the start.
 */
export function timeline(song) {
  const steps = new Map();
  song.parts.forEach((part, p) => {
    let time = 0;
    part.events.forEach((event, index) => {
      if (!steps.has(time)) steps.set(time, { time, items: [] });
      steps.get(time).items.push({ part: p, index, event });
      time += beatsOf(event);
    });
  });
  return [...steps.values()].sort((a, b) => a.time - b.time);
}

/** Rests that fill `beats` beats, longest first (e.g. 3.5 beats → half, quarter, eighth). */
export function restsFor(beats) {
  const rests = [];
  for (const d of ["w", "h", "q", "8", "16"]) {
    while (beats >= DURATIONS[d].beats - 1e-9) {
      rests.push({ notes: [], duration: d });
      beats -= DURATIONS[d].beats;
    }
  }
  return rests;
}

/** Make all parts equally long by adding rests at the end of the shorter ones. */
export function padParts(parts) {
  const length = Math.max(0, ...parts.map(partLength));
  for (const part of parts) part.events.push(...restsFor(length - partLength(part)));
}

/** Sort the notes of a chord from low to high (that is how notation programs want them). */
export function sortChord(notes) {
  return [...notes].sort((a, b) => toMidi(a) - toMidi(b));
}

// Every note length, longest first (sorted once: lengthsFor runs for each tied note drawn).
const LONGEST_FIRST = Object.entries(DURATIONS).sort((a, b) => b[1].beats - a[1].beats);

/**
 * Note lengths that together last `beats`, longest first (dotted ones too): 3 → ["h."].
 * A rest of less than a sixteenth that no length can fill is left out.
 */
export function lengthsFor(beats) {
  const out = [];
  while (beats > 1e-9) {
    const found = LONGEST_FIRST.find(([, d]) => d.beats <= beats + 1e-9);
    if (!found) break;
    out.push(found[0]);
    beats -= found[1].beats;
  }
  return out;
}

/** The song moved up (or down, when negative) by some half steps, in the new key. */
export function transposeSong(song, semitones) {
  const key = transposeKey(song.key ?? "C", semitones);
  const moved = {
    ...song,
    parts: song.parts.map((part) => ({
      ...part,
      events: part.events.map((event) => ({
        ...event,
        // Whole octaves keep each note's spelling; other steps spell it the new key's way.
        notes: event.notes.map((note) =>
          semitones % 12 === 0 ? { ...note, octave: note.octave + semitones / 12 } : spellInKey(toMidi(note) + semitones, key)),
      })),
    })),
  };
  if (KEYS[key] === 0) delete moved.key;
  else moved.key = key;
  return moved;
}
