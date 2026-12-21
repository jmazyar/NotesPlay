// audio.js — makes sound with Tone.js (loaded from vendor/tone.js as the global `Tone`).
import { frequency, DURATIONS } from "./music.js";

let synth = null;
let tuningA4 = 440; // reference tuning in Hz
let playbackId = 0; // changes on every start/stop, so old timers know to quit

/** Browsers only allow sound after a click or tap, so this runs inside click handlers. */
async function ensureAudio() {
  if (Tone.getContext().state !== "running") await Tone.start();
  if (!synth) {
    synth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: "triangle" },
      envelope: { attack: 0.005, decay: 0.3, sustain: 0.4, release: 0.8 },
    }).toDestination();
    synth.volume.value = -8;
  }
}

/** Set the reference tuning (A4 = 440 Hz by default). */
export function setTuning(a4) {
  tuningA4 = a4;
}

// We turn notes into Hz ourselves (see frequency() in music.js),
// so the tuning setting is respected.
const toHz = (notes) => [].concat(notes).map((n) => frequency(n, tuningA4));

/** Play one note (or an array of notes together, a chord) right now. */
export async function playNote(notes, seconds = 0.5) {
  await ensureAudio();
  synth.triggerAttackRelease(toHz(notes), seconds);
}

/**
 * Play a list of events one after another.
 * Each event is an array of notes played together (1 note = melody, more = chord).
 * onStep(index) runs when each event starts, so the screen can highlight it.
 */
export async function playSequence(events, { bpm = 100, onStep, onDone } = {}) {
  stop();
  await ensureAudio();
  const myId = ++playbackId;
  const beat = 60 / bpm; // seconds per quarter note
  const start = Tone.now() + 0.1;
  let time = start;

  events.forEach((chord, index) => {
    const seconds = DURATIONS[chord[0].duration].beats * beat;
    synth.triggerAttackRelease(toHz(chord), seconds * 0.9, time);
    setTimeout(() => myId === playbackId && onStep?.(index), (time - Tone.now()) * 1000);
    time += seconds;
  });

  setTimeout(() => myId === playbackId && onDone?.(), (time - Tone.now()) * 1000);
}

/** Stop everything. Rebuilding the synth also cancels notes scheduled for later. */
export function stop() {
  playbackId++;
  if (synth) {
    synth.dispose();
    synth = null;
  }
}
