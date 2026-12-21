// audio.js — makes sound with Tone.js (loaded from vendor/tone.js as the global `Tone`).
//
// Two instruments:
//   "piano": recordings of a real grand piano (in sounds/piano), used once they are loaded;
//   "synth": a simple electronic sound, always ready.
import { frequency } from "./music.js";
import { timeline, songLength, beatsOf } from "./song.js";

let synth = null;
let piano = null;
let pianoReady = false;
let sound = "piano"; // which instrument to use
let tuningA4 = 440; // reference tuning in Hz
let part = null; // the notes scheduled by playSong

// The piano was recorded every 3 half steps (A, C, D♯, F♯); Tone.js fills in the notes between.
const SAMPLES = {};
for (let octave = 1; octave <= 7; octave++) {
  for (const name of ["A", "C", "Ds", "Fs"]) {
    const note = `${name}${octave}`;
    if ((octave === 1 && name !== "A") || (octave === 7 && name !== "C")) continue;
    SAMPLES[note.replace("s", "#")] = `${note}.mp3`;
  }
}

/** True on iPhone and iPad, where the silent switch also mutes web pages (on older iOS). */
export const isAppleMobile =
  /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

/** Browsers only allow sound after a click or tap, so this runs inside click handlers. */
async function ensureAudio() {
  // Newer Safari: play like a music app, even when the silent switch is on.
  if (navigator.audioSession) navigator.audioSession.type = "playback";
  if (Tone.getContext().state !== "running") await Tone.start();
  if (!synth) {
    synth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: "triangle" },
      envelope: { attack: 0.005, decay: 0.3, sustain: 0.4, release: 0.8 },
    }).toDestination();
    synth.volume.value = -8;
  }
  if (!piano) {
    piano = new Tone.Sampler({
      urls: SAMPLES,
      baseUrl: "sounds/piano/",
      release: 1,
      onload: () => (pianoReady = true),
      onerror: (e) => console.warn("Piano sound not available, using the synthesizer:", e),
    }).toDestination();
  }
}

/** The instrument to play with now. */
function instrument() {
  return sound === "piano" && pianoReady ? piano : synth;
}

/** "piano" or "synth". */
export function setSound(name) {
  sound = name;
}

/** Set the reference tuning (A4 = 440 Hz by default). */
export function setTuning(a4) {
  tuningA4 = a4;
}

// We turn notes into Hz ourselves (see frequency() in music.js),
// so the tuning setting is respected by both instruments.
const toHz = (notes) => notes.map((n) => frequency(n, tuningA4));

/** Play one note, or an array of notes together (a chord), right now. */
export async function playNote(notes, seconds = 0.6) {
  await ensureAudio();
  instrument().triggerAttackRelease(toHz([].concat(notes)), seconds);
}

let playId = 0; // goes up on every stop, so a play that is still starting knows it was stopped

/**
 * Play a song (see song.js): all parts together.
 * onStep(index) runs when each moment of the song's timeline starts, so the screen can
 * highlight it; onDone() runs at the end (not when stopped).
 */
export async function playSong(song, { bpm = 100, onStep, onDone } = {}) {
  stop();
  const mine = playId;
  await ensureAudio(); // the piano sounds may still be loading…
  if (mine !== playId) return; // …and Stop (or another Play) was pressed meanwhile
  const beat = 60 / bpm; // seconds per quarter note
  const steps = timeline(song).map((step, index) => ({ time: step.time * beat, index, step }));
  const transport = Tone.getTransport();

  part = new Tone.Part((time, { index, step }) => {
    for (const { event } of step.items) {
      if (event.notes.length) instrument().triggerAttackRelease(toHz(event.notes), beatsOf(event) * beat * 0.95, time);
    }
    Tone.getDraw().schedule(() => onStep?.(index), time);
  }, steps).start(0);

  transport.scheduleOnce((time) => {
    Tone.getDraw().schedule(() => {
      stop();
      onDone?.();
    }, time);
  }, songLength(song) * beat + 0.3);
  transport.start("+0.05");
}

/** Stop playing. Notes planned for later are cancelled too. */
export function stop() {
  playId++;
  if (typeof Tone === "undefined") return;
  Tone.getDraw().cancel(0); // highlights that were planned but not shown yet
  const transport = Tone.getTransport();
  transport.stop();
  transport.cancel();
  part?.dispose();
  part = null;
  synth?.releaseAll();
  piano?.releaseAll();
}
