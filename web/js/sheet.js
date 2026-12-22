// sheet.js — the staff: drawing it, putting a song on it, undo and redo, keeping it in
// the browser, and the ⋯ More menu's staff options (clef, time, key, hands, move all notes).
import { DURATIONS, parseNote, toMidi, detectScales, KEYS, keyLabel } from "./music.js";
import { emptySong, allNotes, isEmpty, barStarts, timeOf, TIME_SIGNATURES, transposeSong } from "./song.js";
import { playNote } from "./audio.js";
import { drawStaff } from "./staff.js";
import { parseTime } from "./songs.js";
import { $, state, activePart, showToast, noNotes, closeMoreMenu, loadSetting, saveSetting } from "./app.js";
import { select, moveByDrag, addAt, renderEditBar } from "./editing.js";
import { stopStaff, updateLoopRange } from "./playback.js";
import { endPractice } from "./practice.js";
import { forgetLastWrite, piano } from "./keyboard.js";

let staffView = null; // what drawStaff returned: lights up the notes that play

/** Draw the staff and everything that depends on the song. Call after every change. */
export function render() {
  saveSoon();
  showWelcome();
  staffView = drawStaff($("#staff"), state.song, {
    highlight: state.highlight,
    selected: state.selected,
    showNames: $("#names").checked,
    colours: $("#colours").checked,
    onSelect: select,
    onMove: moveByDrag,
    onAdd: addAt,
  });
  $("#clef").value = activePart().clef;
  const { beats, unit } = timeOf(state.song);
  $("#time").value = `${beats}/${unit}`;
  $("#key").value = state.song.key ?? "C";
  // Two staves: choose which one the piano writes to, and the left hand can be taken away again.
  const twoHands = state.song.parts.length > 1;
  $("#write-hand").hidden = !twoHands;
  for (const b of document.querySelectorAll("#write-hand button")) b.classList.toggle("selected", Number(b.dataset.hand) === Math.min(state.writeHand, state.song.parts.length - 1));
  $("#add-hand").textContent = twoHands ? "✕ Remove the left hand" : "🎹 Add a left hand (bass staff)";
  updateLoopRange();
  // The piano grows when the song has notes past its keys, so every note can be played (and practised).
  const midis = allNotes(state.song).map(toMidi);
  piano?.fit(midis.length ? Math.min(...midis) : null, midis.length ? Math.max(...midis) : null);

  const guesses = detectScales(allNotes(state.song));
  $("#scale-guess").textContent = guesses.length
    ? `These notes fit: ${guesses.map((g) => g.name).join(" · ")}`
    : isEmpty(state.song) ? "No notes yet: tap the staff, play the piano, pick a song or scale, or read an image." : "";
  $("#scale-guess").title = $("#scale-guess").textContent; // one line on screen: the rest when pointed at
  renderEditBar();
}

/** Light up the moment `index` of the timeline (-1: none). */
export function showPlaying(index) {
  state.highlight = index;
  staffView?.setPlaying(index);
}
/** Scroll the staff (not the page) so that a note is visible. */
export function keepInView(note) {
  const staff = $("#staff");
  if (!note) return;
  const box = note.getBoundingClientRect(), view = staff.getBoundingClientRect();
  if (box.top < view.top + 20 || box.bottom > view.bottom - 20) {
    staff.scrollTop += box.top - view.top - view.height / 3;
  }
}
export const keepPlayingInView = () => keepInView($("#staff .playing"));
/** A note just written: keep it in view, also when the music wrapped to a lower row. */
export const keepNoteInView = (part, index) => keepInView($(`#staff .note-target[data-part="${part}"][data-index="${index}"]`));

/** Scroll the piano to the middle of the song's notes (middle C when there are none). */
export function showSongOnPiano() {
  const midis = allNotes(state.song).map(toMidi);
  piano?.scrollTo(midis.length ? Math.round((Math.min(...midis) + Math.max(...midis)) / 2) : 60);
}

/** Put a song on the staff. `id`: the sample or saved song it is, for its best score. */
export function setSong(song, id = null) {
  remember();
  state.songId = id;
  stopStaff();
  state.song = song;
  state.highlight = -1;
  state.selected = null;
  $("#loop-from").value = 1;
  $("#loop-to").value = barStarts(song).length;
  $("#practice-hint").hidden = true;
  render();
  showSongOnPiano();
}

// The first time (with nothing on the staff yet), three big choices instead of an empty staff.
const WELCOMED = "playnotes-welcomed";
let welcomed = loadSetting(WELCOMED, "1") === "1"; // storage off: no welcome every time
function setWelcomed() {
  welcomed = true;
  saveSetting(WELCOMED, "1");
}
function showWelcome() {
  if (!welcomed && !isEmpty(state.song)) setWelcomed(); // notes on the staff: the app is found
  const show = !welcomed && isEmpty(state.song);
  $("#welcome").hidden = !show;
  $("#staff").hidden = show;
}

// ---------------------------------------------------------------------------
// Undo and redo: a copy of the song is kept before every change
// ---------------------------------------------------------------------------
const changes = { past: [], future: [] }; // copies of the song (and which song it is), as JSON
const HISTORY_SIZE = 200;

const snapshot = () => JSON.stringify({ song: state.song, songId: state.songId });

/** Call before changing the song, so the change can be undone. */
export function remember() {
  endPractice(); // the notes to practise change
  forgetLastWrite(); // a key held now starts a new note
  changes.past.push(snapshot());
  if (changes.past.length > HISTORY_SIZE) changes.past.shift();
  changes.future = [];
  updateHistoryButtons();
}
function travel(from, to) {
  if (!from.length) return;
  endPractice(); // the notes to practise change
  forgetLastWrite();
  to.push(snapshot());
  stopStaff();
  ({ song: state.song, songId: state.songId } = JSON.parse(from.pop())); // its best score goes to the right song
  state.highlight = -1;
  state.selected = null;
  render();
  updateHistoryButtons();
}
export const undo = () => travel(changes.past, changes.future);
export const redo = () => travel(changes.future, changes.past);
function updateHistoryButtons() {
  $("#undo").disabled = changes.past.length === 0;
  $("#redo").disabled = changes.future.length === 0;
}

// ---------------------------------------------------------------------------
// Saving: the staff and tempo are kept in the browser, so they are still there next time.
// Saving waits for a quiet moment (not on every key while playing fast), and happens
// at once when the page is closed or hidden.
// ---------------------------------------------------------------------------
const SAVED = "playnotes-player";
let saveTimer = null;
function saveSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(save, 400);
}
function save() {
  clearTimeout(saveTimer);
  saveSetting(SAVED, JSON.stringify({ song: state.song, tempo: $("#tempo").value, songId: state.songId }));
}
/** Only a song that is fully readable: a broken one would stop the staff from drawing. */
export function validSong(song) {
  try {
    if (!Array.isArray(song?.parts) || song.parts.length === 0) return false;
    const validNote = (n) => toMidi(parseNote(`${n.letter}${n.accidental}${n.octave}`)) === toMidi(n);
    const valid = song.parts.every(
      (p) => ["treble", "bass"].includes(p.clef) && p.events.every((e) => Object.hasOwn(DURATIONS, e.duration) && Array.isArray(e.notes) && e.notes.every(validNote))
    );
    if (song.time) parseTime(`${song.time.beats}/${song.time.unit}`); // throws when broken
    return valid && (song.key == null || KEYS[song.key] !== undefined);
  } catch {
    return false;
  }
}
/** The notes kept from last time, if any, onto the staff (before the first render). */
export function restoreSaved() {
  try {
    const saved = JSON.parse(loadSetting(SAVED));
    if (!validSong(saved?.song)) return;
    state.song = saved.song;
    state.songId = saved.songId ?? null;
    if (saved.tempo) $("#tempo").value = saved.tempo;
  } catch {
    // Nothing saved, or something unreadable: start empty.
  }
}

/** A change to the song from one of the controls below: undoable, then drawn. */
function change(update) {
  remember();
  update();
  render();
}

export function setUpSheet() {
  for (const button of document.querySelectorAll("[data-welcome]")) {
    button.addEventListener("click", () => {
      setWelcomed();
      const choice = button.dataset.welcome;
      render();
      if (choice === "write") return showToast("Play the piano below, or tap the staff, to write notes.");
      document.querySelector(`[data-tab="${choice}"]`).click();
      document.querySelector(`[data-panel="${choice}"]`).scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  $("#undo").addEventListener("click", undo);
  $("#redo").addEventListener("click", redo);

  $("#tempo").addEventListener("change", save);
  window.addEventListener("pagehide", save);
  document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && save());

  $("#clear").addEventListener("click", () => {
    if (noNotes()) return;
    setSong(emptySong(activePart().clef, state.song.time));
    showToast("The staff is empty. ↶ Undo brings the notes back.");
  });
  $("#add-hand").addEventListener("click", () => {
    closeMoreMenu();
    const parts = state.song.parts;
    if (parts.length > 1) {
      if (parts.slice(1).some((p) => p.events.length) && !window.confirm("Remove the left hand and its notes?")) return;
      remember();
      parts.length = 1;
      state.writeHand = 0;
    } else {
      remember();
      parts.push({ clef: "bass", events: [] });
      state.writeHand = 1;
      showToast("Now the piano writes to the left hand. Switch hands next to the note lengths.");
    }
    state.selected = null;
    render();
  });
  for (const button of document.querySelectorAll("#write-hand button")) {
    button.addEventListener("click", () => {
      state.writeHand = Number(button.dataset.hand);
      state.selected = null;
      render();
    });
  }

  for (const time of TIME_SIGNATURES) $("#time").add(new Option(time, time));
  $("#time").addEventListener("change", (e) => change(() => (state.song.time = parseTime(e.target.value))));
  // Key: the sharps or flats at the start of each line. The notes keep their sound.
  for (const key of Object.keys(KEYS).sort((a, b) => Math.abs(KEYS[a]) - Math.abs(KEYS[b]) || KEYS[b] - KEYS[a])) {
    $("#key").add(new Option(keyLabel(key), key));
  }
  $("#key").addEventListener("change", (e) =>
    change(() => {
      if (e.target.value === "C") delete state.song.key;
      else state.song.key = e.target.value;
    })
  );
  $("#clef").addEventListener("change", (e) => change(() => (activePart().clef = e.target.value)));
  // Move every note up or down (half a step, or an octave), the key along with them.
  for (const button of document.querySelectorAll("[data-transpose]")) {
    button.addEventListener("click", () => {
      if (noNotes()) return;
      change(() => (state.song = transposeSong(state.song, Number(button.dataset.transpose))));
      const first = allNotes(state.song)[0];
      if (first) playNote(first, 0.4); // hear where it went
    });
  }

  $("#names").addEventListener("change", render);
  // Colour notes by pitch, on the staff and the piano: easier to find the key at first.
  const COLOURS = "playnotes-colours";
  $("#colours").checked = loadSetting(COLOURS) === "1";
  $("#piano").classList.toggle("coloured", $("#colours").checked);
  $("#colours").addEventListener("change", (e) => {
    saveSetting(COLOURS, e.target.checked ? "1" : "0");
    $("#piano").classList.toggle("coloured", e.target.checked);
    render();
  });
}
