// tabs.js — the tab bar, and the Scales tab.
import { SCALES, ROOTS, buildScale, stepPattern, toMidi, pitchClass, prettyName } from "./music.js";
import { songFromNotes } from "./song.js";
import { playSong } from "./audio.js";
import { $, state, playBpm } from "./app.js";
import { setSong } from "./sheet.js";
import { stopStaff } from "./playback.js";
import { endPractice } from "./practice.js";
import { piano } from "./keyboard.js";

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
  const tabs = [...document.querySelectorAll("[role=tab]")];
  const select = (tab) => {
    for (const t of tabs) {
      t.setAttribute("aria-selected", t === tab);
      t.tabIndex = t === tab ? 0 : -1; // Tab moves to the chosen tab only; the arrows move between them
    }
    for (const panel of document.querySelectorAll(".tab-panel")) panel.hidden = panel.dataset.panel !== tab.dataset.tab;
  };
  for (const tab of tabs) {
    // Screen readers: which panel belongs to which tab.
    const panel = $(`.tab-panel[data-panel="${tab.dataset.tab}"]`);
    tab.id = `tab-${tab.dataset.tab}`;
    panel.id = `panel-${tab.dataset.tab}`;
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", tab.id);
    tab.setAttribute("aria-controls", panel.id);
    tab.tabIndex = tab.getAttribute("aria-selected") === "true" ? 0 : -1;
    tab.addEventListener("click", () => select(tab));
    // ← → (and Home, End) move to the next tab, like the tabs of other apps.
    tab.addEventListener("keydown", (event) => {
      const i = tabs.indexOf(tab);
      const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[event.key];
      if (next == null || event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      event.stopPropagation(); // not also "select the next note" on the staff
      const to = tabs[(next + tabs.length) % tabs.length];
      select(to);
      to.focus();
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
}
