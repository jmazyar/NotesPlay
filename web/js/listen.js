// listen.js — from sound to notes: a recording of one melody (sung, hummed, whistled or
// played one note at a time) becomes a song for the staff. No page code here, so it can be
// tested with made-up sound (see dev/tests/listen.test.mjs).
//
// 1. pitchTrack: the pitch of every short moment (frame), with the YIN method, and how loud it is.
// 2. framesToNotes: moments with the same steady pitch become one note (start, end, MIDI number).
// 3. notesToSong: the notes are fitted to beats (the tempo is guessed, or given) and written
//    with note lengths and rests, in the key that needs the fewest sharps and flats.
import { DURATIONS, KEYS, spellInKey, keyAccidentals } from "./music.js";
import { restsFor } from "./song.js";

const RATE = 11025; // the sound is analysed at this rate: enough for a melody, and fast
const WINDOW = 512; // samples per frame (46 ms: two periods of the lowest note)
const HOP = 128; // a new frame every 12 ms
const LOWEST_HZ = 70; // about C♯2: a low voice
const HIGHEST_HZ = 1500; // about F♯6: a high whistle

/**
 * The pitch of each moment of `samples` (one channel, numbers from −1 to 1, recorded at
 * `sampleRate`). Returns { frames: [{ time, hz, loud, quiet }], seconds } where hz is null
 * when the moment has no clear pitch (silence, noise, a consonant), and quiet is true in a silence.
 */
export function pitchTrack(samples, sampleRate) {
  const sound = downsample(samples, sampleRate);
  const rate = sampleRate / Math.max(1, Math.floor(sampleRate / RATE));
  const minLag = Math.floor(rate / HIGHEST_HZ), maxLag = Math.ceil(rate / LOWEST_HZ);
  const frames = [];
  const diff = new Float32Array(maxLag + 1);
  for (let start = 0; start + WINDOW + maxLag <= sound.length; start += HOP) {
    // Loudness over a short part in the middle of the frame (12 ms), so the short dip
    // between two notes sung one after another shows.
    let energy = 0;
    const middle = start + WINDOW / 2;
    for (let i = middle - HOP / 2; i < middle + HOP / 2; i++) energy += sound[i] * sound[i];
    const loud = Math.sqrt(energy / HOP);
    frames.push({ time: (start + WINDOW / 2) / rate, hz: loud > 1e-4 ? yin(sound, start, minLag, maxLag, diff, rate) : null, loud });
  }
  // Quiet moments have no pitch: below a tenth of the loudest part (or almost silent).
  const loudest = Math.max(0, ...frames.map((f) => f.loud));
  const quiet = Math.max(0.004, loudest * 0.1);
  for (const f of frames) if (f.loud < quiet) Object.assign(f, { hz: null, quiet: true });
  return { frames, seconds: sound.length / rate };
}

/** Average groups of samples down to about RATE samples a second (also a simple low-pass filter). */
function downsample(samples, sampleRate) {
  const step = Math.max(1, Math.floor(sampleRate / RATE));
  if (step === 1) return Float32Array.from(samples);
  const out = new Float32Array(Math.floor(samples.length / step));
  for (let i = 0; i < out.length; i++) {
    let sum = 0;
    for (let k = 0; k < step; k++) sum += samples[i * step + k];
    out[i] = sum / step;
  }
  return out;
}

/**
 * YIN (de Cheveigné and Kawahara, 2002): the period is the shift at which the sound best
 * matches itself. Returns the frequency in Hz, or null when nothing matches well enough.
 */
function yin(sound, start, minLag, maxLag, diff, rate) {
  for (let lag = 1; lag <= maxLag; lag++) {
    let sum = 0;
    for (let i = start; i < start + WINDOW; i++) {
      const d = sound[i] - sound[i + lag];
      sum += d * d;
    }
    diff[lag] = sum;
  }
  // Normalised by the running mean, so the first good match (not lag 0) stands out.
  let running = 0;
  diff[0] = 1;
  for (let lag = 1; lag <= maxLag; lag++) {
    running += diff[lag];
    diff[lag] = running ? (diff[lag] * lag) / running : 1;
  }
  const THRESHOLD = 0.2;
  let lag = minLag;
  while (lag <= maxLag && diff[lag] >= THRESHOLD) lag++;
  if (lag > maxLag) return null;
  while (lag + 1 <= maxLag && diff[lag + 1] < diff[lag]) lag++; // down to the bottom of that dip
  // Between samples: the bottom of a parabola through the lag and its neighbours.
  const a = diff[lag - 1], b = diff[lag], c = diff[lag + 1] ?? b;
  const shift = a + c - 2 * b ? (a - c) / (2 * (a + c - 2 * b)) : 0;
  return rate / (lag + Math.max(-1, Math.min(1, shift)));
}

/**
 * Moments with the same steady pitch become notes: [{ start, end, midi }] in seconds.
 * A note starts where the pitch changes, after a silence, or where the sound dips and
 * comes back (the same note sung twice). Very short bits (slides between notes) are left out.
 */
export function framesToNotes(frames, { a4 = 440, shortest = 0.07 } = {}) {
  // Each moment as a MIDI number with cents (69 = A4), smoothed over 5 moments so a
  // wobble or a slide does not break a note in pieces.
  const raw = frames.map((f) => (f.hz ? 69 + 12 * Math.log2(f.hz / a4) : null));
  const midi = raw.map((m, i) => {
    if (m == null) return null;
    const near = raw.slice(Math.max(0, i - 2), i + 3).filter((x) => x != null).sort((x, y) => x - y);
    return Math.round(near[Math.floor(near.length / 2)]);
  });
  const notes = [];
  let current = null;
  const finish = () => {
    if (current && current.end - current.start >= shortest) notes.push(current);
    current = null;
  };
  const hop = frames.length > 1 ? frames[1].time - frames[0].time : 0.01;
  frames.forEach((f, i) => {
    if (f.quiet && notes.length && !current) notes.at(-1).silenceAfter = true;
    if (midi[i] == null) {
      if (current && f.quiet) current.silenceAfter = true;
      return finish();
    }
    // The same note again: the sound fell to less than half of the note's loudest and rose again.
    const again = current && current.midi === midi[i] && current.dipped && f.loud > current.peak * 0.7;
    if (!current || current.midi !== midi[i] || again) {
      finish();
      current = { start: f.time - hop / 2, end: f.time + hop / 2, midi: midi[i], peak: f.loud, dipped: false };
      return;
    }
    current.end = f.time + hop / 2;
    current.peak = Math.max(current.peak, f.loud);
    if (f.loud < current.peak * 0.45) current.dipped = true;
  });
  finish();
  // A note cut in two by a short moment without pitch but not quiet (a crack in the voice):
  // join them again. After a silence (a breath) it is the same note sung again.
  const joined = [];
  for (const note of notes) {
    const last = joined.at(-1);
    if (last && last.midi === note.midi && note.start - last.end < 0.04 && !last.silenceAfter) last.end = note.end;
    else joined.push({ start: note.start, end: note.end, midi: note.midi, silenceAfter: note.silenceAfter });
  }
  return joined.map(({ start, end, midi }) => ({ start, end, midi }));
}

/** A tempo that fits the notes: most notes of a tune are quarters or eighths, so the usual gap between them is a beat or half of one. */
export function guessTempo(notes) {
  const gaps = notes.slice(1).map((n, i) => n.start - notes[i].start).filter((g) => g > 0.08).sort((a, b) => a - b);
  if (!gaps.length) return 100;
  let bpm = 60 / gaps[Math.floor(gaps.length / 2)];
  while (bpm < 60) bpm *= 2;
  while (bpm > 150) bpm /= 2;
  return Math.round(bpm);
}

// Lengths a note can have, longest first.
const LENGTHS = Object.entries(DURATIONS).sort((a, b) => b[1].beats - a[1].beats);
/** The note length closest to `beats` (at least a sixteenth). */
function nearestLength(beats) {
  return LENGTHS.reduce((best, entry) => (Math.abs(entry[1].beats - beats) < Math.abs(best[1].beats - beats) ? entry : best))[0];
}

/**
 * The key signature that fits the notes best: the fewest notes that need their own sharp,
 * flat or natural sign, then the fewest sharps or flats in the signature.
 */
export function keyFor(midis) {
  const signs = (key) => {
    const signature = keyAccidentals(key);
    return midis.filter((m) => {
      const note = spellInKey(m, key);
      return note.accidental !== (signature[note.letter] ?? "");
    }).length;
  };
  const score = (key) => signs(key) * 10 + Math.abs(KEYS[key]);
  return Object.keys(KEYS).reduce((best, key) => (score(key) < score(best) ? key : best), "C");
}

/**
 * Write the notes as a song: { song, bpm }. Times are fitted to sixteenths of a beat at
 * `bpm` (guessed when not given). A note lasts until the next one starts, unless there is
 * a clear silence between them: then a rest is written.
 */
export function notesToSong(notes, { bpm } = {}) {
  bpm = bpm || guessTempo(notes);
  const beat = 60 / bpm;
  const t0 = notes[0]?.start ?? 0;
  const grid = (t) => Math.round(((t - t0) / beat) * 4) / 4; // in beats, to the nearest sixteenth
  const midis = notes.map((n) => n.midi);
  const key = keyFor(midis);
  const events = [];
  let position = 0; // beats written so far
  notes.forEach((note, i) => {
    const next = notes[i + 1];
    const start = Math.max(position, grid(note.start));
    if (start - position >= 0.25) {
      events.push(...restsFor(start - position)); // a silence before this note
      position = start;
    }
    const end = next && next.start - note.end < beat / 2 ? grid(next.start) : grid(note.end);
    const duration = nearestLength(Math.max(0.25, end - position));
    events.push({ notes: [spellInKey(note.midi, key)], duration });
    position += DURATIONS[duration].beats;
  });
  const low = midis.filter((m) => m < 60).length;
  const clef = low > midis.length / 2 ? "bass" : "treble";
  const song = { parts: [{ clef, events }], ...(key !== "C" && { key }) };
  return { song, bpm };
}

/** All three steps: samples → { song, bpm, notes }. options: { bpm, a4 }. */
export function transcribe(samples, sampleRate, { bpm, a4 = 440 } = {}) {
  const { frames } = pitchTrack(samples, sampleRate);
  const notes = framesToNotes(frames, { a4 });
  return { ...notesToSong(notes, { bpm }), notes };
}
