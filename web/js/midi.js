// midi.js — saves a song (see song.js) as a Standard MIDI File, which music programs
// (MuseScore, GarageBand, …) and keyboards can open. One track per part.
import { toMidi, KEYS } from "./music.js";
import { beatsOf, timeOf, countLength } from "./song.js";

const TICKS = 480; // per quarter note

/** The song as the bytes of a .mid file. */
export function songToMidi(song, bpm = 100) {
  const { beats, unit } = timeOf(song);
  const tempo = Math.round(60000000 / bpm); // microseconds per quarter note
  const first = [
    ...meta(0x51, [(tempo >> 16) & 255, (tempo >> 8) & 255, tempo & 255]),
    // Time signature: beats, the unit as a power of 2, MIDI clocks (24 a quarter) per
    // metronome click (a dotted quarter, 36, in 6/8), and 32nd notes per quarter.
    ...meta(0x58, [beats, Math.log2(unit), Math.round(24 * countLength(song)), 8]),
    ...meta(0x59, [(KEYS[song.key] ?? 0) & 255, 0]), // key signature: sharps (or flats, below 0)
    ...meta(0x2f, []), // end of track
  ];
  const tracks = [first, ...song.parts.map((part, channel) => partTrack(part, channel))];
  return new Uint8Array([
    ...ascii("MThd"), ...int32(6), 0, 1, 0, tracks.length, (TICKS >> 8) & 255, TICKS & 255,
    ...tracks.flatMap((track) => [...ascii("MTrk"), ...int32(track.length), ...track]),
  ]);
}

/** Note-on and note-off messages for one part, on its own channel. */
function partTrack(part, channel) {
  const messages = []; // { tick, bytes }
  let tick = 0;
  for (const event of part.events) {
    const length = Math.round(beatsOf(event) * TICKS);
    for (const note of event.notes) {
      const key = toMidi(note);
      messages.push({ tick, bytes: [0x90 | channel, key, 80] });
      messages.push({ tick: tick + length, bytes: [0x80 | channel, key, 0] });
    }
    tick += length;
  }
  // In time order, and a note ends before the next one starts on the same tick.
  messages.sort((a, b) => a.tick - b.tick || (a.bytes[0] & 0xf0) - (b.bytes[0] & 0xf0));
  const bytes = [];
  let now = 0;
  for (const { tick: at, bytes: message } of messages) {
    bytes.push(...varLength(at - now), ...message);
    now = at;
  }
  bytes.push(...meta(0x2f, []));
  return bytes;
}

const meta = (type, data) => [0, 0xff, type, data.length, ...data];
const ascii = (text) => [...text].map((c) => c.charCodeAt(0));
const int32 = (n) => [(n >>> 24) & 255, (n >> 16) & 255, (n >> 8) & 255, n & 255];

/** MIDI writes time gaps 7 bits per byte, the high bit set on all bytes but the last. */
function varLength(n) {
  const out = [n & 127];
  while ((n >>= 7)) out.unshift((n & 127) | 128);
  return out;
}
