// practice.js — 🎯 Practice, two ways, for the right hand (the top staff), the left hand or both:
//   Wait for me: the app shows a note and waits until you play it, then the next.
//   Play along:  the music plays without your hand; you play it in time and get a score.
// Both keep to the bars to repeat when 🔁 Repeat is on.
import { toMidi, prettyName } from "./music.js";
import { timeline, isEmpty } from "./song.js";
import { playSong } from "./audio.js";
import { starsFor, recordScore } from "./library.js";
import { $, state, playBpm, showToast, closeOnClickOutside, looping } from "./app.js";
import { render, showPlaying, keepPlayingInView } from "./sheet.js";
import { stopStaff, showCount, playRange } from "./playback.js";
import { piano } from "./keyboard.js";
import { renderScores } from "./songs-tab.js";

const practice = { on: false, mode: "wait", hand: "right", queue: [], position: 0, pressed: new Set(), along: null };
const HAND_PARTS = { right: [0], left: [1], both: [0, 1] };
/** The parts the chosen hand plays (just the one there is, for a melody). */
const handParts = () => (state.song.parts.length > 1 ? HAND_PARTS[practice.hand] : [0]);
const handName = () => (state.song.parts.length > 1 ? { right: "right hand", left: "left hand", both: "both hands" }[practice.hand] : "");

export const practising = () => practice.on;
export const playingAlong = () => practice.on && practice.mode === "along";

/** The notes to play, moment by moment: [{ step, time, notes, midis }]. */
function practiceQueue() {
  const { from, to } = playRange();
  const parts = handParts();
  const queue = [];
  timeline(state.song).forEach((step, index) => {
    if (step.time < from - 1e-9 || step.time >= to - 1e-9) return;
    const notes = step.items.filter((i) => parts.includes(i.part)).flatMap((i) => i.event.notes);
    if (notes.length) queue.push({ step: index, time: step.time, notes, midis: [...new Set(notes.map(toMidi))] });
  });
  return queue;
}

export function startPractice(mode = "wait") {
  $("#practice-menu").open = false;
  stopStaff();
  state.selected = null;
  practice.queue = practiceQueue();
  if (!practice.queue.length) return showToast(isEmpty(state.song) ? "Put some notes on the staff first." : "That hand has no notes here.");
  practice.on = true;
  practice.mode = mode;
  practice.position = 0;
  practice.pressed.clear();
  $("#practice").setAttribute("aria-pressed", true);
  render();
  if (mode === "wait") return showPracticeStep();
  playAlong();
}
/** The message line under the staff; `done` shows it as a result. */
function showHint(text, done = false) {
  const hint = $("#practice-hint");
  hint.hidden = false;
  hint.classList.toggle("done", done);
  hint.textContent = text;
}
function showPracticeStep() {
  const item = practice.queue[practice.position];
  if (!item) {
    showHint(`🎉 Well done! You played all ${practice.queue.length} notes.`, true);
    return endPractice(true);
  }
  const names = item.notes.map((n) => prettyName(n)).join(" + ");
  showHint(`Play ${names}  ·  note ${practice.position + 1} of ${practice.queue.length}`);
  piano.showHint(item.midis);
  showPlaying(item.step);
  keepPlayingInView();
}
/** A key pressed while practising. */
export function practiceKey(midi) {
  if (practice.mode === "along") return alongKey(midi);
  // Wait for me: the right key (all of a chord) moves on, a wrong one flashes red.
  const item = practice.queue[practice.position];
  if (!item.midis.includes(midi)) return piano.flashWrong(midi);
  practice.pressed.add(midi);
  if (item.midis.every((m) => practice.pressed.has(m))) {
    practice.position++;
    practice.pressed.clear();
    showPracticeStep();
  }
}

// Play along: a note counts when its key goes down less than this before or after its time.
const ON_TIME_MS = 250;
function playAlong() {
  const along = { due: new Map(), early: [], hit: 0, total: 0 }; // due: step → { at, midis left }
  practice.along = along;
  for (const item of practice.queue) along.total += item.midis.length;
  const byStep = new Map(practice.queue.map((item) => [item.step, item]));
  showHint(`Play the ${handName() || "notes"} with the music. Get ready…`);
  state.playing = true;
  playSong(state.song, {
    bpm: playBpm(),
    ...playRange(),
    loop: false,
    metronome: $("#metronome").checked,
    countIn: true, // a bar to get ready
    mute: handParts(),
    onCount: showCount,
    onStep: (i) => {
      showPlaying(i);
      keepPlayingInView();
      const item = byStep.get(i);
      if (!item) return;
      const now = performance.now();
      piano.showHint(item.midis);
      const left = new Set(item.midis);
      // Keys pressed a moment early count too.
      along.early = along.early.filter((e) => now - e.time < ON_TIME_MS);
      for (const e of along.early) if (left.delete(e.midi)) along.hit++;
      along.early = [];
      along.due.set(i, { at: now, left, midis: item.midis });
    },
    onDone: () => {
      state.playing = false;
      finishPlayAlong();
    },
  });
}
function alongKey(midi) {
  const along = practice.along;
  const now = performance.now();
  for (const [step, due] of along.due) {
    if (now - due.at > ON_TIME_MS) along.due.delete(step); // too late for that one
    else if (due.left.delete(midi)) return void along.hit++;
    // The same key again, just after it counted: a double tap, not the next note played early.
    else if (due.midis.includes(midi) && now - due.at < ON_TIME_MS / 2) return;
  }
  along.early.push({ midi, time: now }); // perhaps the next note, a moment early
}
function finishPlayAlong() {
  const { hit, total } = practice.along;
  const score = Math.round((100 * hit) / total);
  const stars = starsFor(score);
  // A best score counts for the whole song only, not for a few looped bars.
  const best = state.songId != null && !looping() && recordScore(state.songId, score);
  showHint(
    `${"⭐".repeat(stars) || "🙂"} ${score}%: ${hit} of ${total} notes on time.` +
      (best ? " A new best!" : "") +
      (stars < 3 ? " Try it slower: ⋯ More → Speed." : ""),
    true
  );
  renderScores();
  endPractice(true);
}

/** Stop practising. `keepMessage`: leave the result line under the staff. */
export function endPractice(keepMessage = false) {
  if (!practice.on) return;
  practice.on = false;
  if (practice.mode === "along" && state.playing) stopStaff();
  $("#practice").setAttribute("aria-pressed", false);
  piano.showHint(null);
  showPlaying(-1);
  if (!keepMessage) $("#practice-hint").hidden = true;
}

export function setUpPractice() {
  const menu = $("#practice-menu");
  // While practising, the 🎯 button ends it; otherwise it opens the choices.
  $("#practice").addEventListener("click", (event) => {
    if (!practice.on) return;
    event.preventDefault();
    endPractice();
  });
  menu.addEventListener("toggle", () => {
    $("#hand-choice").hidden = state.song.parts.length < 2;
  });
  for (const button of document.querySelectorAll("#hand-choice button")) {
    button.addEventListener("click", () => {
      practice.hand = button.dataset.hand;
      for (const b of document.querySelectorAll("#hand-choice button")) b.classList.toggle("selected", b === button);
    });
  }
  $("#practice-wait").addEventListener("click", () => startPractice("wait"));
  $("#practice-along").addEventListener("click", () => startPractice("along"));
  closeOnClickOutside(menu);
}
