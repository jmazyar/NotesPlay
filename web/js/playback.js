// playback.js — playing the staff: ▶ Play and ■ Stop, the speed, the count-in and the loop's bars.
import { DURATIONS, toMidi } from "./music.js";
import { timeline, isEmpty, songLength, barStarts } from "./song.js";
import { playSong, stop } from "./audio.js";
import { $, state, selectedEvent, playBpm } from "./app.js";
import { showPlaying, keepPlayingInView } from "./sheet.js";
import { renderEditBar } from "./editing.js";
import { endPractice, playingAlong, startPractice } from "./practice.js";
import { piano } from "./keyboard.js";

/** Play the staff (from the selected note, or the loop's bars), lighting up each note and key. */
export function playStaff() {
  if (isEmpty(state.song)) return;
  endPractice();
  const steps = timeline(state.song);
  state.playing = true;
  playSong(state.song, {
    bpm: playBpm(),
    ...playRange(),
    loop: $("#loop").checked,
    metronome: $("#metronome").checked,
    countIn: $("#count-in").checked,
    onCount: showCount,
    onStep: (i) => {
      showPlaying(i);
      keepPlayingInView();
      for (const { event } of steps[i].items) for (const note of event.notes) piano.flash(toMidi(note), 300);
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

/** The bars to loop or practise ("bars 2 to 4"), in beats: { from, to }. All of it when Loop is off. */
export function playRange() {
  if (!$("#loop").checked) return { from: selectedStart(), to: songLength(state.song) };
  const starts = barStarts(state.song);
  const first = Number($("#loop-from").value) - 1, last = Number($("#loop-to").value);
  return { from: starts[first] ?? 0, to: starts[last] ?? songLength(state.song) };
}
/** Where the selected note starts, in beats: playing starts there ("Play from here"). 0 when none is. */
function selectedStart() {
  if (!selectedEvent()) return 0;
  const { part, index } = state.selected;
  return state.song.parts[part].events.slice(0, index).reduce((sum, e) => sum + DURATIONS[e.duration].beats, 0);
}
/** Keep the loop's bars inside the song (and the whole song while Loop is off). */
export function updateLoopRange() {
  const bars = barStarts(state.song).length;
  const from = $("#loop-from"), to = $("#loop-to");
  from.max = to.max = bars;
  if (!$("#loop").checked || Number(to.value) > bars || !Number(to.value)) to.value = bars;
  from.value = Math.min(Math.max(1, Number(from.value) || 1), Number(to.value));
}

export function setUpPlayback() {
  $("#play").addEventListener("click", playStaff);
  $("#stop").addEventListener("click", stopStaff);
  for (const button of document.querySelectorAll("#speed button")) {
    button.addEventListener("click", () => {
      state.speed = Number(button.dataset.speed);
      for (const b of document.querySelectorAll("#speed button")) b.classList.toggle("selected", b === button);
      // The new speed at once (playing along starts again from its beginning).
      if (playingAlong()) startPractice("along");
      else if (state.playing) playStaff();
    });
  }
  $("#loop").addEventListener("change", () => {
    $("#loop-range").hidden = !$("#loop").checked;
    updateLoopRange();
    renderEditBar(); // "Play from here" only plays from the note when not looping
  });
  for (const id of ["#loop-from", "#loop-to"]) {
    $(id).addEventListener("change", () => {
      if (Number($("#loop-to").value) < Number($("#loop-from").value)) $("#loop-to").value = $("#loop-from").value;
      updateLoopRange();
    });
  }
}
