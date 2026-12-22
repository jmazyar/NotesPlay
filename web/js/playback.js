// playback.js — playing the staff: ▶ Play and ■ Stop, 🔁 Repeat and its bars, the speed and the count-in.
import { DURATIONS, toMidi } from "./music.js";
import { timeline, isEmpty, songLength, barStarts } from "./song.js";
import { playSong, stop, setLoop } from "./audio.js";
import { $, state, selectedEvent, playBpm, looping, showToast } from "./app.js";
import { showPlaying, keepPlayingInView } from "./sheet.js";
import { renderEditBar } from "./editing.js";
import { endPractice, playingAlong, startPractice } from "./practice.js";
import { piano } from "./keyboard.js";

/** Play the staff (see playRange), lighting up each note and key. */
export function playStaff() {
  if (isEmpty(state.song)) return;
  endPractice();
  const steps = timeline(state.song);
  state.playing = true;
  playSong(state.song, {
    bpm: playBpm(),
    ...playRange(),
    loop: looping(),
    metronome: $("#metronome").checked,
    countIn: $("#count-in").checked,
    onCount: showCount,
    onStep: (i) => {
      showPlaying(i);
      keepPlayingInView();
      const midis = steps[i].items.flatMap(({ event }) => event.notes.map(toMidi));
      for (const midi of midis) piano.flash(midi, 300);
      if (midis.length) piano.reveal(midis[0]); // a narrow piano scrolls to the keys that sound
    },
    onDone: () => {
      state.playing = false;
      showPlaying(-1);
    },
  });
}
export function stopStaff() {
  stop();
  showCount(null);
  state.playing = false; // (first: ending play-along stops the staff only while it plays)
  if (playingAlong()) endPractice(); // Stop also ends playing along
  showPlaying(-1);
}
/** The count-in, big over the staff: "1", "2", "3", "4", then the music. */
export function showCount(n) {
  $("#count").hidden = n == null;
  if (n != null) $("#count").textContent = n;
}

/** The bars to repeat ("bars 2 to 4"), in beats: { from, to }. The whole song while 🔁 Repeat is off. */
function loopBars() {
  const end = songLength(state.song);
  if (!looping()) return { from: 0, to: end };
  const starts = barStarts(state.song);
  const first = Number($("#loop-from").value) - 1, last = Number($("#loop-to").value);
  return { from: starts[first] ?? 0, to: starts[last] ?? end };
}
/** True when Play starts at the selected note: there is one, inside the bars that play. */
export function playsFromSelected() {
  if (!selectedEvent()) return false;
  const { from, to } = loopBars(), at = selectedStart();
  return at >= from - 1e-9 && at < to - 1e-9;
}
/**
 * What Play plays, and practice practises, in beats: { from, to }. The bars to repeat (or the
 * whole song), from the selected note on when there is one in them ("Play from here").
 * Repeating, it goes back to that note each time.
 */
export function playRange() {
  const bars = loopBars();
  return playsFromSelected() ? { from: selectedStart(), to: bars.to } : bars;
}
/** Where the selected note starts, in beats: playing starts there ("Play from here"). 0 when none is. */
function selectedStart() {
  if (!selectedEvent()) return 0;
  const { part, index } = state.selected;
  return state.song.parts[part].events.slice(0, index).reduce((sum, e) => sum + DURATIONS[e.duration].beats, 0);
}
/** Keep the bars to repeat inside the song (and the whole song while 🔁 Repeat is off). */
export function updateLoopRange() {
  const bars = barStarts(state.song).length;
  const from = $("#loop-from"), to = $("#loop-to");
  from.max = to.max = bars;
  if (!looping() || Number(to.value) > bars || !Number(to.value)) to.value = bars;
  from.value = Math.min(Math.max(1, Number(from.value) || 1), Number(to.value));
}

export function setUpPlayback() {
  $("#play").addEventListener("click", playStaff);
  $("#stop").addEventListener("click", stopStaff);
  for (const button of document.querySelectorAll("#speed button")) {
    button.addEventListener("click", () => {
      state.speed = Number(button.dataset.speed);
      for (const b of document.querySelectorAll("#speed button")) b.classList.toggle("selected", b === button);
      renderEditBar(); // the Play button shows the speed
      // The new speed at once (playing along starts again from its beginning).
      if (playingAlong()) startPractice("along");
      else if (state.playing) playStaff();
    });
  }
  $("#loop").addEventListener("click", () => {
    const on = !looping();
    $("#loop").setAttribute("aria-pressed", on);
    $("#loop-range").hidden = !on;
    updateLoopRange();
    renderEditBar(); // "Play from here" only when the selected note is in the bars to repeat
    if (state.playing && !playingAlong()) setLoop(on); // what plays now repeats, or ends
    if (on) showToast("Repeat is on. Choose which bars in ⋯ More.");
  });
  for (const id of ["#loop-from", "#loop-to"]) {
    $(id).addEventListener("change", () => {
      if (Number($("#loop-to").value) < Number($("#loop-from").value)) $("#loop-to").value = $("#loop-from").value;
      updateLoopRange();
      renderEditBar();
    });
  }
}
