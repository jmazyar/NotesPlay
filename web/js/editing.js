// editing.js — changing the notes on the staff: select, the edit bar, dragging,
// adding by tapping, copy and paste, and the keyboard shortcuts for all of it.
import { DURATIONS, moveStep, inKey, baseDuration, isDotted, withDot, prettyName } from "./music.js";
import { playNote } from "./audio.js";
import { $, state, activePart, selectedEvent, selectedEvents, newLength, showToast, speedLabel, loadSetting, saveSetting } from "./app.js";
import { render, remember, undo, redo, keepNoteInView } from "./sheet.js";
import { playStaff, stopStaff, playsFromSelected } from "./playback.js";

// The help under the staff: its ✕ hides it for good (⚙️ Reset settings brings it back).
export const EDIT_HINT_CLOSED = "playnotes-edit-hint-closed";
const editHintClosed = () => loadSetting(EDIT_HINT_CLOSED) === "1";
function setUpEditHint() {
  $("#edit-hint-close").addEventListener("click", () => {
    saveSetting(EDIT_HINT_CLOSED, "1");
    $("#edit-hint").hidden = true;
  });
}

/** A tap on a note: select it (again: unselect). With Shift, select all notes up to it. */
export function select(part, index, extend = false) {
  const now = state.selected;
  if (extend && now?.part === part) {
    // Shift: select everything from the first selected note to this one.
    const first = Math.min(now.index, index), last = Math.max(now.end ?? now.index, index);
    state.selected = { part, index: first, end: last };
    return render();
  }
  const same = now?.part === part && now.index === index && now.end == null;
  state.selected = same ? null : { part, index };
  render();
  const event = selectedEvent();
  if (event?.notes.length) playNote(event.notes, 0.5);
}

/** One line or space up (+1) or down (−1), with the sharp or flat the key gives that note. */
function moveNotes(event, steps) {
  const key = state.song.key;
  event.notes = event.notes.map((n) => {
    let moved = n;
    for (let i = 0; i < Math.abs(steps); i++) moved = moveStep(moved, Math.sign(steps));
    return key ? inKey(moved, key) : steps ? { ...moved, accidental: "" } : moved;
  });
}
/** A note dragged up or down on the staff (with the others selected along with it). */
export function moveByDrag(part, index, steps) {
  const inSelection = state.selected?.part === part && index >= state.selected.index && index <= (state.selected.end ?? state.selected.index);
  if (!inSelection) state.selected = { part, index };
  remember();
  for (const event of selectedEvents()) moveNotes(event, steps);
  render();
  const event = state.song.parts[part].events[index];
  if (event.notes.length) playNote(event.notes, 0.4);
}

/** A tap on an empty spot of the staff: add that note there, with the chosen length. */
export function addAt(part, index, note) {
  remember();
  state.song.parts[part].events.splice(index, 0, { notes: [note], duration: newLength() });
  state.selected = null;
  render();
  keepNoteInView(part, index);
  playNote(note, 0.5);
}

// Copy and paste: the selected notes, to put them somewhere else (after the selection, or at the end).
let clipboard = null;
function copySelection(cut = false) {
  const events = selectedEvents();
  if (!events.length) return;
  clipboard = structuredClone(events);
  if (cut) edit("delete");
  else showToast(`${events.length === 1 ? "1 note" : `${events.length} notes`} copied. Paste puts them after the selected note, or at the end.`);
  renderEditBar();
}
function paste() {
  if (!clipboard) return;
  remember();
  const part = state.selected ? state.selected.part : state.song.parts.indexOf(activePart());
  const events = state.song.parts[part].events;
  const at = state.selected ? (state.selected.end ?? state.selected.index) + 1 : events.length;
  events.splice(at, 0, ...structuredClone(clipboard));
  state.selected = { part, index: at, end: at + clipboard.length - 1 };
  render();
  keepNoteInView(part, state.selected.end);
}

/** The edit bar shows what is selected (and hides the bar for new notes meanwhile). */
export function renderEditBar() {
  const event = selectedEvent();
  $("#edit-bar").hidden = !event;
  $("#edit-hint").hidden = !!event || editHintClosed();
  $("#write-bar").hidden = !!event; // while a note is selected, the edit bar sets its length
  // With a note selected, Play starts at that note instead of the beginning (see playRange).
  // A speed other than the song's own is shown too, so it is not forgotten.
  const from = event && playsFromSelected() ? '▶ Play<span class="wide"> from here</span>' : "▶ Play";
  $("#play").innerHTML = state.speed === 1 ? from : `${from} · ${speedLabel()}`;
  $("#paste").hidden = !clipboard;
  if (!event) return;
  const count = selectedEvents().length;
  const what = event.notes.length ? event.notes.map((n) => prettyName(n)).join(" + ") : "Rest";
  $("#edit-label").textContent = count > 1 ? `${count} notes` : `${what} · ${DURATIONS[event.duration].label.toLowerCase()}`;
  $('#edit-bar [data-edit="more"]').disabled = (state.selected.end ?? state.selected.index) >= state.song.parts[state.selected.part].events.length - 1;
  for (const b of document.querySelectorAll("#edit-bar [data-length]")) {
    b.classList.toggle("selected", b.dataset.length === baseDuration(event.duration));
  }
  $('#edit-bar [data-edit="dot"]').setAttribute("aria-pressed", isDotted(event.duration));
}

/** A button of the edit bar (or its key): change the selected notes, or select others. */
function edit(action) {
  const event = selectedEvent();
  if (!event) return;
  const part = state.song.parts[state.selected.part];
  const events = selectedEvents(); // every change applies to all selected notes
  const end = state.selected.end ?? state.selected.index;
  if (!["done", "prev", "next", "more"].includes(action)) remember();
  if (action === "done") state.selected = null;
  else if (action === "delete") {
    part.events.splice(state.selected.index, events.length);
    const index = Math.min(state.selected.index, part.events.length - 1);
    state.selected = index >= 0 ? { part: state.selected.part, index } : null;
  } else if (action === "prev" || action === "next") {
    const index = action === "next" ? end + 1 : state.selected.index - 1;
    if (index >= 0 && index < part.events.length) state.selected = { part: state.selected.part, index };
  } else if (action === "more") {
    if (end + 1 < part.events.length) state.selected = { ...state.selected, end: end + 1 };
  } else if (action === "up" || action === "down") {
    for (const e of events) moveNotes(e, action === "up" ? 1 : -1);
  } else if (["#", "b", "n"].includes(action)) {
    for (const e of events) e.notes = e.notes.map((n) => ({ ...n, accidental: action === "n" ? "" : action }));
  } else if (action === "rest") {
    for (const e of events) e.notes = [];
  } else if (action === "dot") {
    const dotted = !isDotted(event.duration);
    for (const e of events) e.duration = withDot(e.duration, dotted);
  } else if (action === "copy") {
    return copySelection();
  }
  render();
  const now = selectedEvent();
  if (now?.notes.length && action !== "done") playNote(now.notes, 0.4);
}

// Keys for writing and editing (the piano's letters are handled in piano.js):
//   Ctrl+Z undo, Ctrl+Y (or Ctrl+Shift+Z) redo, Ctrl+C copy, Ctrl+X cut, Ctrl+V paste
//   with a note selected: ↑ ↓ move it, ← → select another, Shift+→ select one more, . dot, Delete, Esc done
//   always: 1–5 note length (whole … sixteenth), . dotted, R rest, Space play / stop
const EDIT_KEYS = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "prev", ArrowRight: "next", Delete: "delete", Backspace: "delete", Escape: "done", ".": "dot" };
const LENGTH_KEYS = { 1: "w", 2: "h", 3: "q", 4: "8", 5: "16" };

function onKey(event) {
  if (event.target.closest("input, select, textarea")) return; // typing in a box
  if (event.ctrlKey || event.metaKey) {
    const k = event.key.toLowerCase();
    if ((k === "z" || k === "y") && !event.altKey) (k === "y" || event.shiftKey ? redo : undo)();
    else if (k === "c" && state.selected) copySelection();
    else if (k === "x" && state.selected) copySelection(true);
    else if (k === "v" && clipboard && $('[data-panel="image"]').hidden) paste(); // on the Image tab it pastes a picture
    else return;
    return event.preventDefault();
  }
  if (event.altKey) return;
  const key = event.key;
  if (state.selected && event.shiftKey && key === "ArrowRight") {
    event.preventDefault();
    edit("more");
  } else if (state.selected && EDIT_KEYS[key]) {
    event.preventDefault();
    edit(EDIT_KEYS[key]);
  } else if (event.repeat) {
    return; // the keys below act once per press
  } else if (LENGTH_KEYS[key]) {
    event.preventDefault();
    // With a note selected, it changes that note; otherwise the length of new notes.
    $(state.selected ? `#edit-bar [data-length="${LENGTH_KEYS[key]}"]` : `#duration [data-value="${LENGTH_KEYS[key]}"]`).click();
  } else if (key === ".") {
    $("#dot").click();
  } else if (key.toLowerCase() === "r") {
    event.preventDefault();
    if (state.selected) edit("rest");
    else $("#rest").click();
  } else if (key === " " && !event.target.closest("button:not(.key), summary, a")) {
    event.preventDefault(); // (a focused button keeps its own Space)
    if (state.playing) stopStaff();
    else playStaff();
  }
}

export function setUpEditing() {
  setUpEditHint();
  $("#paste").addEventListener("click", paste);
  for (const button of document.querySelectorAll("#edit-bar [data-edit]")) {
    button.addEventListener("click", () => edit(button.dataset.edit));
  }
  for (const button of document.querySelectorAll("#edit-bar [data-length]")) {
    button.addEventListener("click", () => {
      const events = selectedEvents();
      if (events.length) remember();
      for (const event of events) event.duration = withDot(button.dataset.length, isDotted(event.duration)); // keep the dot
      render();
    });
  }
  window.addEventListener("keydown", onKey);
}
