// app.js — what every part of the page shares: the state, `$`, a toast, and small helpers.
// The other ui modules import from here; main.js starts them in order.
import { withDot } from "./music.js";
import { emptySong, isEmpty } from "./song.js";

export const $ = (selector) => document.querySelector(selector);

// The song on the staff (see song.js), and what is selected or playing.
export const state = {
  song: emptySong(),
  highlight: -1, // index in timeline(song) that is playing now
  selected: null, // { part, index } of the selected event (with `end` when several are), or null
  duration: "q", // length for new notes
  dotted: false, // new notes are dotted (one and a half times as long)
  scaleNotes: [], // the scale chosen on the Scales tab
  playing: false, // the staff is playing
  speed: 1, // a part of the song's tempo: 0.5 (🐢 half) … 1 (the song's own) … 1.5
  writeHand: 0, // the staff new notes go to: 0 the top (right hand), 1 the bottom (left hand)
  songId: null, // the sample song or "My song" on the staff, if any: scores are kept per song
};

/** The part that new notes go to: the one with the selected note, or the chosen hand. */
export const activePart = () => state.song.parts[state.selected?.part ?? Math.min(state.writeHand, state.song.parts.length - 1)];
export const selectedEvent = () => state.selected && state.song.parts[state.selected.part].events[state.selected.index];
/** All selected events: one, or several next to each other (Shift-click, "Select more"). */
export const selectedEvents = () =>
  state.selected ? state.song.parts[state.selected.part].events.slice(state.selected.index, (state.selected.end ?? state.selected.index) + 1) : [];

/** The length for new notes and rests: the chosen note length, dotted or not. */
export const newLength = () => withDot(state.duration, state.dotted);
/** The song's own tempo, in beats a minute ("Normal" speed); links and files keep this one. */
export const bpm = () => Number($("#tempo").value) || 100;
/** How fast it plays: the song's tempo times the chosen speed (½× … 1½×). */
export const playBpm = () => Math.max(20, Math.round(bpm() * state.speed));
/** The speed as shown on buttons: "½×", "1¼×"… */
export const speedLabel = (speed = state.speed) => ({ 0.5: "½×", 0.75: "¾×", 1.25: "1¼×", 1.5: "1½×" })[speed] ?? `${speed}×`;
/** 🔁 Repeat is on: the chosen bars play again and again. */
export const looping = () => $("#loop").getAttribute("aria-pressed") === "true";

/** A short message at the bottom of the screen. */
let toastTimer;
export function showToast(text) {
  const toast = $("#toast");
  toast.textContent = text;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.hidden = true), 2500);
}

/** True (after saying so) when the staff is empty: for buttons that need notes. */
export function noNotes() {
  if (!isEmpty(state.song)) return false;
  showToast("Put some notes on the staff first.");
  return true;
}

/** The ⋯ More menu closes when one of its actions is chosen. */
export const closeMoreMenu = () => ($("#more-menu").open = false);
/** A drop-down menu (<details>) closes on a click anywhere else. */
export function closeOnClickOutside(menu) {
  document.addEventListener("click", (e) => {
    if (menu.open && !menu.contains(e.target)) menu.open = false;
  });
}

// Small settings kept in the browser. Private browsing or full storage: the app works without them.
/** The value kept under `name`: null when none is, `unreadable` when the storage is off. */
export function loadSetting(name, unreadable = null) {
  try {
    return localStorage.getItem(name);
  } catch {
    return unreadable;
  }
}
export function saveSetting(name, value) {
  try {
    localStorage.setItem(name, value);
  } catch {}
}
export function removeSetting(name) {
  try {
    localStorage.removeItem(name);
  } catch {}
}
