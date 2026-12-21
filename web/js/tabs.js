// tabs.js — the tab bar, and the Scales and Quiz tabs.
import { SCALES, ROOTS, buildScale, stepPattern, toMidi, pitchClass, prettyName } from "./music.js";
import { songFromNotes } from "./song.js";
import { playNote, playSong } from "./audio.js";
import { createQuiz } from "./quiz.js";
import { $, state, playBpm } from "./app.js";
import { setSong } from "./sheet.js";
import { stopStaff } from "./playback.js";
import { endPractice } from "./practice.js";
import { piano } from "./keyboard.js";

export let quiz = null; // made by setUpTabs()

const currentScale = () => buildScale($("#root").value, $("#scale").value, Number($("#scale-octave").value));

/** Bass clef when most notes are below middle C. */
function clefFor(notes) {
  const low = notes.filter((n) => toMidi(n) < 60).length;
  return low > notes.length / 2 ? "bass" : "treble";
}

/** The chosen scale: shown on the piano, and used to name the black keys. */
export function updateScale() {
  state.scaleNotes = currentScale();
  $("#pattern").textContent = stepPattern($("#scale").value);
  piano.markScale(new Set(state.scaleNotes.map(pitchClass)), pitchClass(state.scaleNotes[0]));
}

export function setUpTabs() {
  for (const tab of document.querySelectorAll("[role=tab]")) {
    tab.addEventListener("click", () => {
      for (const t of document.querySelectorAll("[role=tab]")) t.setAttribute("aria-selected", t === tab);
      for (const panel of document.querySelectorAll(".tab-panel")) panel.hidden = panel.dataset.panel !== tab.dataset.tab;
      if (tab.dataset.tab === "quiz") quiz.start();
    });
  }

  // Scales tab
  for (const root of ROOTS) {
    $("#root").add(new Option(prettyName({ letter: root[0], accidental: root.slice(1) }, false), root));
  }
  for (const [key, scale] of Object.entries(SCALES)) $("#scale").add(new Option(scale.name, key));
  for (const id of ["#root", "#scale", "#scale-octave"]) $(id).addEventListener("change", updateScale);
  $("#scale-write").addEventListener("click", () => {
    const notes = currentScale();
    setSong(songFromNotes(notes, clefFor(notes)));
  });
  $("#scale-play").addEventListener("click", () => {
    const notes = currentScale();
    endPractice();
    stopStaff(); // a running "Play" of the staff is stopped by this
    playSong(songFromNotes(notes), { bpm: playBpm(), onStep: (i) => piano.flash(toMidi(notes[i]), 300) });
  });

  // Quiz tab: learn to read notes
  quiz = createQuiz($('[data-panel="quiz"]'), {
    playNote: (note) => playNote([note], 0.6),
    flashKey: (midi) => piano.flash(midi, 700),
  });
}
