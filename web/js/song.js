// song.js — what is on the staff, and when each note sounds.
//
// A song has one or more parts (staves) that play at the same time, like the
// right and left hand of piano music:
//
//   song  = { parts: [ part, part, ... ] }
//   part  = { clef: "treble" | "bass", events: [ event, event, ... ] }
//   event = { notes: [ note, ... ], duration: "w" | "h" | "q" | "8" }
//           (a "." after the duration makes it dotted: "q." lasts 1½ beats)
//
// An event with one note is a single note, with more notes a chord, and with
// no notes a rest (silence). The events of a part follow one after another.
import { DURATIONS, toMidi } from "./music.js";

export const beatsOf = (event) => DURATIONS[event.duration].beats;

export function emptySong(clef = "treble") {
  return { parts: [{ clef, events: [] }] };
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
  for (const d of ["w", "h", "q", "8"]) {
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
