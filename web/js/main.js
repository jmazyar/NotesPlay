// main.js — connects the page (buttons, tabs, piano, staff) to the music code.
import {
  SCALES, ROOTS, DURATIONS, moveStep, baseDuration, isDotted, withDot, buildScale, stepPattern, spellMidi, toMidi, pitchClass,
  detectScales, prettyName,
} from "./music.js";
import { emptySong, songFromNotes, allNotes, timeline, isEmpty, songLength, barStarts, timeOf, TIME_SIGNATURES } from "./song.js";
import { playNote, noteOn, noteOff, playSong, stop, setTuning, setSound, isAppleMobile } from "./audio.js";
import { drawStaff } from "./staff.js";
import { SONGS, songFromText, parseTime } from "./songs.js";
import { songToMidi } from "./midi.js";
import { linkFor, songFromLink, download } from "./share.js";
import { createPiano } from "./piano.js";
import { VERSION } from "./version.js";

const $ = (selector) => document.querySelector(selector);

// ---------------------------------------------------------------------------
// State: the song on the staff (see song.js), and what is selected or playing.
// ---------------------------------------------------------------------------
const state = {
  song: emptySong(),
  highlight: -1, // index in timeline(song) that is playing now
  selected: null, // { part, index } of the selected event, or null
  duration: "q", // length for new notes
  dotted: false, // new notes are dotted (one and a half times as long)
  scaleNotes: [], // the scale chosen on the Scales tab
  playing: false, // the staff is playing
};

/** The part that new notes go to: the one with the selected note, or the first. */
const activePart = () => state.song.parts[state.selected?.part ?? 0];
const selectedEvent = () => state.selected && state.song.parts[state.selected.part].events[state.selected.index];

let staffView = null; // what drawStaff returned: lights up the notes that play

function render() {
  save();
  staffView = drawStaff($("#staff"), state.song, {
    highlight: state.highlight,
    selected: state.selected,
    showNames: $("#names").checked,
    onSelect: select,
    onAdd: addAt,
  });
  $("#clef").value = activePart().clef;
  const { beats, unit } = timeOf(state.song);
  $("#time").value = `${beats}/${unit}`;
  updateLoopRange();

  const notes = allNotes(state.song);
  const guesses = detectScales(notes);
  $("#scale-guess").textContent = guesses.length
    ? `These notes fit: ${guesses.map((g) => g.name).join(" · ")}`
    : isEmpty(state.song) ? "No notes yet: tap the staff, play the piano, pick a song or scale, or read an image." : "";
  renderEditBar();
}

function setSong(song) {
  remember();
  stopStaff();
  state.song = song;
  state.highlight = -1;
  state.selected = null;
  $("#loop-from").value = 1;
  $("#loop-to").value = barStarts(song).length;
  $("#practice-hint").hidden = true;
  render();
}

/** A short message at the bottom of the screen. */
let toastTimer;
function showToast(text) {
  const toast = $("#toast");
  toast.textContent = text;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.hidden = true), 2500);
}

/** Bass clef when most notes are below middle C. */
function clefFor(notes) {
  const low = notes.filter((n) => toMidi(n) < 60).length;
  return low > notes.length / 2 ? "bass" : "treble";
}

// ---------------------------------------------------------------------------
// Toolbar: play, stop, undo, clear
// ---------------------------------------------------------------------------
const bpm = () => Number($("#tempo").value) || 100;

$("#play").addEventListener("click", playStaff);

function playStaff() {
  if (isEmpty(state.song)) return;
  endPractice();
  const steps = timeline(state.song);
  state.playing = true;
  playSong(state.song, {
    bpm: bpm(),
    ...playRange(),
    loop: $("#loop").checked,
    metronome: $("#metronome").checked,
    countIn: $("#count-in").checked,
    onStep: (i) => {
      showPlaying(i);
      keepInView($("#staff .playing"));
      for (const { event } of steps[i].items) for (const note of event.notes) piano.flash(toMidi(note), 300);
    },
    onDone: () => {
      state.playing = false;
      showPlaying(-1);
    },
  });
}
function stopStaff() {
  stop();
  state.playing = false;
  showPlaying(-1);
}
/** Light up the moment `index` of the timeline (-1: none). */
function showPlaying(index) {
  state.highlight = index;
  staffView?.setPlaying(index);
}
/** Scroll the staff (not the page) so that a note is visible. */
function keepInView(note) {
  const staff = $("#staff");
  if (!note) return;
  const box = note.getBoundingClientRect(), view = staff.getBoundingClientRect();
  if (box.top < view.top + 20 || box.bottom > view.bottom - 20) {
    staff.scrollTop += box.top - view.top - view.height / 3;
  }
}

$("#stop").addEventListener("click", stopStaff);

// ---------------------------------------------------------------------------
// Time signature, loop and practice
// ---------------------------------------------------------------------------
for (const time of TIME_SIGNATURES) $("#time").add(new Option(time, time));
$("#time").addEventListener("change", (e) => {
  remember();
  state.song.time = parseTime(e.target.value);
  render();
});

/** The bars to loop or practise ("bars 2 to 4"), in beats: { from, to }. All of it when Loop is off. */
function playRange() {
  if (!$("#loop").checked) return { from: 0, to: songLength(state.song) };
  const starts = barStarts(state.song);
  const first = Number($("#loop-from").value) - 1, last = Number($("#loop-to").value);
  return { from: starts[first] ?? 0, to: starts[last] ?? songLength(state.song) };
}
/** Keep the loop's bars inside the song (and the whole song while Loop is off). */
function updateLoopRange() {
  const bars = barStarts(state.song).length;
  const from = $("#loop-from"), to = $("#loop-to");
  from.max = to.max = bars;
  if (!$("#loop").checked || Number(to.value) > bars || !Number(to.value)) to.value = bars;
  from.value = Math.min(Math.max(1, Number(from.value) || 1), Number(to.value));
}
$("#loop").addEventListener("change", () => {
  $("#loop-range").hidden = !$("#loop").checked;
  updateLoopRange();
});
for (const id of ["#loop-from", "#loop-to"]) {
  $(id).addEventListener("change", () => {
    if (Number($("#loop-to").value) < Number($("#loop-from").value)) $("#loop-to").value = $("#loop-from").value;
    updateLoopRange();
  });
}

// Practice: the app shows a note and waits until you play it on the piano, then the next.
// It follows the top staff (the right hand), in the loop's bars when Loop is on.
const practice = { on: false, queue: [], position: 0, pressed: new Set() };

function startPractice() {
  stopStaff();
  state.selected = null;
  const { from, to } = playRange();
  const steps = timeline(state.song);
  practice.queue = [];
  steps.forEach((step, index) => {
    if (step.time < from - 1e-9 || step.time >= to - 1e-9) return;
    const item = step.items.find((i) => i.part === 0 && i.event.notes.length);
    if (item) practice.queue.push({ step: index, notes: item.event.notes, midis: item.event.notes.map(toMidi) });
  });
  if (!practice.queue.length) return showToast("Put some notes on the staff first.");
  practice.on = true;
  practice.position = 0;
  practice.pressed.clear();
  $("#practice").setAttribute("aria-pressed", true);
  render();
  showPracticeStep();
}
function showPracticeStep() {
  const item = practice.queue[practice.position];
  const hint = $("#practice-hint");
  hint.hidden = false;
  hint.classList.toggle("done", !item);
  if (!item) {
    hint.textContent = `🎉 Well done! You played all ${practice.queue.length} notes.`;
    return endPractice(true);
  }
  const names = item.notes.map((n) => prettyName(n)).join(" + ");
  hint.textContent = `Play ${names}  ·  note ${practice.position + 1} of ${practice.queue.length}`;
  piano.showHint(item.midis);
  showPlaying(item.step);
  keepInView($("#staff .playing"));
}
/** A key pressed while practising: the right one (all of a chord) moves on, a wrong one flashes red. */
function practiceKey(midi) {
  const item = practice.queue[practice.position];
  if (!item.midis.includes(midi)) return piano.flashWrong(midi);
  practice.pressed.add(midi);
  if (item.midis.every((m) => practice.pressed.has(m))) {
    practice.position++;
    practice.pressed.clear();
    showPracticeStep();
  }
}
function endPractice(keepMessage = false) {
  if (!practice.on) return;
  practice.on = false;
  $("#practice").setAttribute("aria-pressed", false);
  piano.showHint(null);
  showPlaying(-1);
  if (!keepMessage) $("#practice-hint").hidden = true;
}
$("#practice").addEventListener("click", () => (practice.on ? endPractice() : startPractice()));

// ---------------------------------------------------------------------------
// Share: a link with the notes, a MIDI file, a picture
// ---------------------------------------------------------------------------
const shareMenu = $("#share-menu");
document.addEventListener("click", (e) => {
  if (shareMenu.open && !shareMenu.contains(e.target)) shareMenu.open = false; // a click elsewhere closes it
});
$("#share-link").addEventListener("click", async () => {
  shareMenu.open = false;
  if (isEmpty(state.song)) return showToast("Put some notes on the staff first.");
  const url = linkFor(state.song, bpm());
  try {
    if (navigator.share && navigator.maxTouchPoints > 0) {
      await navigator.share({ title: "NoteScale Player", url }); // the phone's own share sheet
    } else {
      await navigator.clipboard.writeText(url);
      showToast("Link copied. Anyone who opens it sees these notes.");
    }
  } catch (error) {
    if (error.name !== "AbortError") window.prompt("Copy this link:", url);
  }
});
$("#export-midi").addEventListener("click", () => {
  shareMenu.open = false;
  if (isEmpty(state.song)) return showToast("Put some notes on the staff first.");
  download(songToMidi(state.song, bpm()), "notes.mid", "audio/midi");
});
$("#export-png").addEventListener("click", () => {
  shareMenu.open = false;
  if (isEmpty(state.song)) return showToast("Put some notes on the staff first.");
  const canvas = document.createElement("canvas");
  drawStaff(canvas, state.song, { showNames: $("#names").checked, width: 1000 });
  canvas.toBlob((blob) => download(blob, "notes.png"));
});

// ---------------------------------------------------------------------------
// Undo and redo: a copy of the song is kept before every change
// ---------------------------------------------------------------------------
const changes = { past: [], future: [] }; // copies of the song, as JSON
const HISTORY_SIZE = 200;

/** Call before changing the song, so the change can be undone. */
function remember() {
  endPractice(); // the notes to practise change
  changes.past.push(JSON.stringify(state.song));
  if (changes.past.length > HISTORY_SIZE) changes.past.shift();
  changes.future = [];
  updateHistoryButtons();
}
function travel(from, to) {
  if (!from.length) return;
  to.push(JSON.stringify(state.song));
  stopStaff();
  state.song = JSON.parse(from.pop());
  state.highlight = -1;
  state.selected = null;
  render();
  updateHistoryButtons();
}
const undo = () => travel(changes.past, changes.future);
const redo = () => travel(changes.future, changes.past);
function updateHistoryButtons() {
  $("#undo").disabled = changes.past.length === 0;
  $("#redo").disabled = changes.future.length === 0;
}
$("#undo").addEventListener("click", undo);
$("#redo").addEventListener("click", redo);
window.addEventListener("keydown", (event) => {
  if (!(event.ctrlKey || event.metaKey) || event.altKey || event.target.closest("input, select, textarea")) return;
  const key = event.key.toLowerCase();
  if (key === "z" || key === "y") {
    event.preventDefault();
    if (key === "y" || event.shiftKey) redo();
    else undo();
  }
});

// The staff and tempo are kept in the browser, so they are still there next time.
const SAVED = "notescale-player";
function save() {
  try {
    localStorage.setItem(SAVED, JSON.stringify({ song: state.song, tempo: $("#tempo").value }));
  } catch {
    // Private browsing or full storage: the app works without saving.
  }
}
function restoreSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVED));
    if (!Array.isArray(saved?.song?.parts) || saved.song.parts.length === 0) return;
    const valid = saved.song.parts.every((p) => ["treble", "bass"].includes(p.clef) && p.events.every((e) => DURATIONS[e.duration] && Array.isArray(e.notes)));
    if (!valid) return;
    if (saved.song.time) parseTime(`${saved.song.time.beats}/${saved.song.time.unit}`); // throws when broken
    state.song = saved.song;
    if (saved.tempo) $("#tempo").value = saved.tempo;
  } catch {
    // Nothing saved, or something unreadable: start empty.
  }
}
$("#tempo").addEventListener("change", save);
$("#clear").addEventListener("click", () => setSong(emptySong(activePart().clef, state.song.time)));
$("#clef").addEventListener("change", (e) => {
  remember();
  activePart().clef = e.target.value;
  render();
});
$("#names").addEventListener("change", render);

// ---------------------------------------------------------------------------
// Editing: tap a note on the staff to select it, then change it
// ---------------------------------------------------------------------------
function select(part, index) {
  const same = state.selected?.part === part && state.selected?.index === index;
  state.selected = same ? null : { part, index };
  render();
  const event = selectedEvent();
  if (event?.notes.length) playNote(event.notes, 0.5);
}

/** A tap on an empty spot of the staff: add that note there, with the chosen length. */
function addAt(part, index, note) {
  remember();
  state.song.parts[part].events.splice(index, 0, { notes: [note], duration: newLength() });
  state.selected = null;
  render();
  playNote(note, 0.5);
}

function renderEditBar() {
  const event = selectedEvent();
  $("#edit-bar").hidden = !event;
  $("#edit-hint").hidden = !!event;
  $("#write-bar").hidden = !!event; // while a note is selected, the edit bar sets its length
  if (!event) return;
  const what = event.notes.length ? event.notes.map((n) => prettyName(n)).join(" + ") : "Rest";
  $("#edit-label").textContent = `${what} · ${DURATIONS[event.duration].label.toLowerCase()}`;
  for (const b of document.querySelectorAll("#edit-bar [data-length]")) {
    b.classList.toggle("selected", b.dataset.length === baseDuration(event.duration));
  }
  $('#edit-bar [data-edit="dot"]').setAttribute("aria-pressed", isDotted(event.duration));
}

function edit(action) {
  const event = selectedEvent();
  if (!event) return;
  const part = state.song.parts[state.selected.part];
  if (!["done", "prev", "next"].includes(action)) remember();
  if (action === "done") state.selected = null;
  else if (action === "delete") {
    part.events.splice(state.selected.index, 1);
    const index = Math.min(state.selected.index, part.events.length - 1);
    state.selected = index >= 0 ? { part: state.selected.part, index } : null;
  } else if (action === "prev" || action === "next") {
    const index = state.selected.index + (action === "next" ? 1 : -1);
    if (index >= 0 && index < part.events.length) state.selected = { ...state.selected, index };
  } else if (action === "up" || action === "down") {
    event.notes = event.notes.map((n) => moveStep(n, action === "up" ? 1 : -1));
  } else if (["#", "b", "n"].includes(action)) {
    event.notes = event.notes.map((n) => ({ ...n, accidental: action === "n" ? "" : action }));
  } else if (action === "rest") {
    event.notes = [];
  } else if (action === "dot") {
    event.duration = withDot(event.duration, !isDotted(event.duration));
  }
  render();
  const now = selectedEvent();
  if (now?.notes.length && action !== "done") playNote(now.notes, 0.4);
}

for (const button of document.querySelectorAll("#edit-bar [data-edit]")) {
  button.addEventListener("click", () => edit(button.dataset.edit));
}
for (const button of document.querySelectorAll("#edit-bar [data-length]")) {
  button.addEventListener("click", () => {
    const event = selectedEvent();
    if (event) remember();
    if (event) event.duration = withDot(button.dataset.length, isDotted(event.duration)); // keep the dot
    render();
  });
}
window.addEventListener("keydown", (event) => {
  if (!state.selected || event.target.closest("input, select, textarea")) return;
  const action = {
    ArrowUp: "up", ArrowDown: "down", ArrowLeft: "prev", ArrowRight: "next",
    Delete: "delete", Backspace: "delete", Escape: "done", ".": "dot",
  }[event.key];
  if (action) {
    event.preventDefault();
    edit(action);
  }
});

// Shortcuts for writing: 1–5 note length (whole … sixteenth), . dotted, R rest, space play / stop.
const LENGTH_KEYS = { 1: "w", 2: "h", 3: "q", 4: "8", 5: "16" };
window.addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
  if (event.target.closest("input, select, textarea")) return;
  const length = LENGTH_KEYS[event.key];
  if (length) {
    event.preventDefault();
    // With a note selected, it changes that note; otherwise the length of new notes.
    $(state.selected ? `#edit-bar [data-length="${length}"]` : `#duration [data-value="${length}"]`).click();
  } else if (event.key === "." && !state.selected) {
    $("#dot").click();
  } else if (event.key.toLowerCase() === "r") {
    event.preventDefault();
    if (state.selected) edit("rest");
    else $("#rest").click();
  } else if (event.key === " " && !event.target.closest("button:not(.key), summary, a")) {
    event.preventDefault(); // (a focused button keeps its own Space)
    if (state.playing) stopStaff();
    else playStaff();
  }
});

// ---------------------------------------------------------------------------
// Tabs
// ---------------------------------------------------------------------------
for (const tab of document.querySelectorAll("[role=tab]")) {
  tab.addEventListener("click", () => {
    for (const t of document.querySelectorAll("[role=tab]")) t.setAttribute("aria-selected", t === tab);
    for (const panel of document.querySelectorAll(".tab-panel")) panel.hidden = panel.dataset.panel !== tab.dataset.tab;
  });
}

// ---------------------------------------------------------------------------
// Keyboard tab: play the piano, write what you play
// ---------------------------------------------------------------------------
const piano = createPiano($("#piano"), {
  from: 48, // C3
  to: 84, // C6
  onPress(midi) {
    const note = spellMidi(midi, state.scaleNotes);
    delete note.duration; // the length belongs to the event, not the note
    noteOn(midi, note); // sounds while the key is held, like a real piano
    if (practice.on) return practiceKey(midi);
    const event = selectedEvent();
    if (event) {
      remember();
      // Replace the selected note, then select the next one: handy for fixing a picture's notes.
      event.notes = [note];
      const part = state.song.parts[state.selected.part];
      state.selected = state.selected.index + 1 < part.events.length ? { ...state.selected, index: state.selected.index + 1 } : null;
      render();
    } else if ($("#write").checked) {
      remember();
      activePart().events.push({ notes: [note], duration: newLength() });
      render();
    }
  },
  onRelease: (midi) => noteOff(midi),
});
$("#piano").addEventListener("octavechange", (e) => {
  $("#octave").textContent = `C${e.detail}`;
});

for (const button of document.querySelectorAll("#duration button")) {
  button.addEventListener("click", () => {
    state.duration = button.dataset.value;
    for (const b of document.querySelectorAll("#duration button")) b.classList.toggle("selected", b === button);
  });
}
/** The length for new notes and rests: the chosen note length, dotted or not. */
const newLength = () => withDot(state.duration, state.dotted);
$("#dot").addEventListener("click", () => {
  state.dotted = !state.dotted;
  $("#dot").setAttribute("aria-pressed", state.dotted);
});
$("#rest").addEventListener("click", () => {
  remember();
  activePart().events.push({ notes: [], duration: newLength() });
  render();
});

// ---------------------------------------------------------------------------
// Scales tab
// ---------------------------------------------------------------------------
for (const root of ROOTS) {
  $("#root").add(new Option(prettyName({ letter: root[0], accidental: root.slice(1) }, false), root));
}
for (const [key, scale] of Object.entries(SCALES)) $("#scale").add(new Option(scale.name, key));

function currentScale() {
  return buildScale($("#root").value, $("#scale").value, Number($("#scale-octave").value));
}

function updateScale() {
  state.scaleNotes = currentScale();
  $("#pattern").textContent = stepPattern($("#scale").value);
  piano.markScale(new Set(state.scaleNotes.map(pitchClass)), pitchClass(state.scaleNotes[0]));
}

for (const id of ["#root", "#scale", "#scale-octave"]) $(id).addEventListener("change", updateScale);

$("#scale-write").addEventListener("click", () => {
  const notes = currentScale();
  setSong(songFromNotes(notes, clefFor(notes)));
});
$("#scale-play").addEventListener("click", () => {
  const notes = currentScale();
  endPractice();
  stopStaff(); // a running "Play" of the staff is stopped by this
  playSong(songFromNotes(notes), { bpm: bpm(), onStep: (i) => piano.flash(toMidi(notes[i]), 300) });
});

// ---------------------------------------------------------------------------
// Songs tab: load a piece onto the staff and play it
// ---------------------------------------------------------------------------
const LEVEL_STARS = { Beginner: "★", Easy: "★★", Intermediate: "★★★", Advanced: "★★★★" };
for (const song of SONGS) {
  const button = document.createElement("button");
  button.className = "song";
  button.dataset.song = song.id;
  const hands = song.parts.length > 1 ? "Two hands" : "Melody";
  button.innerHTML = `
    <span class="song-icon" aria-hidden="true">${song.parts.length > 1 ? "🎹" : "🎵"}</span>
    <span class="song-text">
      <strong></strong>
      <small></small>
      <span class="badges"><span class="badge level-${song.level.toLowerCase()}"></span><span class="badge"></span></span>
    </span>`;
  button.querySelector("strong").textContent = song.title;
  button.querySelector("small").textContent = song.by;
  const [level, kind] = button.querySelectorAll(".badge");
  level.textContent = `${LEVEL_STARS[song.level]} ${song.level}`;
  kind.textContent = hands;
  button.addEventListener("click", () => {
    for (const b of document.querySelectorAll(".song")) b.classList.toggle("selected", b === button);
    $("#tempo").value = song.tempo;
    setSong(songFromText(song));
    playStaff();
  });
  $("#song-list").append(button);
}

// ---------------------------------------------------------------------------
// Image tab: photo or file → notes
// ---------------------------------------------------------------------------
const status = $("#image-status");

function showStatus(text, isError = false) {
  status.textContent = text;
  status.classList.toggle("error", isError);
}

// The recognizer runs in a background "worker", so the page does not freeze.
// If the browser cannot start one, it runs here instead.
let worker = null;
let requestId = 0;
const waiting = new Map(); // request id → { resolve, reject }

async function recognizeImage(image, options) {
  if (worker !== false) {
    try {
      worker ??= startWorker();
      return await new Promise((resolve, reject) => {
        const id = ++requestId;
        waiting.set(id, { resolve, reject });
        worker.postMessage({ id, image, options });
      });
    } catch (error) {
      if (worker && !error.workerFailed) throw error; // the worker runs, but the picture could not be read
      console.warn("Reading in the background is not possible, reading here instead:", error);
      worker = false;
    }
  }
  const { recognize } = await import("./omr.js");
  return recognize(image, options);
}

function startWorker() {
  const w = new Worker("js/omr-worker.js", { type: "module" });
  w.onmessage = ({ data }) => {
    const request = waiting.get(data.id);
    waiting.delete(data.id);
    if (data.error) request?.reject(new Error(data.error));
    else request?.resolve(data.result);
  };
  // The worker could not load (an older browser): every waiting picture is read here instead.
  w.onerror = (event) => {
    event.preventDefault();
    for (const { reject } of waiting.values()) reject(Object.assign(new Error(event.message || "worker failed"), { workerFailed: true }));
    waiting.clear();
  };
  return w;
}

let reading = 0; // only the last picture chosen is shown
async function readImage(source) {
  const mine = ++reading;
  showStatus("Reading the image…");
  try {
    const img = await loadImage(source);
    const canvas = $("#image-canvas");
    // Work at a sensible size: big photos are slow, tiny screenshots are hard to read.
    const scale = Math.min(1600 / Math.max(img.width, img.height), Math.max(1, 900 / img.width));
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    canvas.hidden = false;

    const result = await recognizeImage(ctx.getImageData(0, 0, canvas.width, canvas.height), {
      clef: $("#image-clef").value,
    });
    if (mine !== reading) return; // another picture was chosen meanwhile
    drawOverlay(ctx, result);
    const found = !isEmpty(result.song) && result.song.parts.length > 0;
    showStatus(result.message, !found);
    if (found) setSong(result.song);
  } catch (error) {
    console.error(error);
    if (mine === reading) showStatus("Could not read this image.", true);
  }
}

function loadImage(source) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = typeof source === "string" ? source : URL.createObjectURL(source);
    const done = () => typeof source !== "string" && URL.revokeObjectURL(url); // free the memory
    img.onload = () => { done(); resolve(img); };
    img.onerror = (e) => { done(); reject(e); };
    img.src = url;
  });
}

/** Show what was found: staff lines in green, note heads in blue with their names, rests dashed. */
function drawOverlay(ctx, result) {
  // The recognizer straightened and resized the picture; undo that for drawing.
  const { width, height } = ctx.canvas;
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.rotate(((result.angle || 0) * Math.PI) / 180);
  ctx.translate(-width / 2, -height / 2);
  ctx.scale(1 / (result.scale || 1), 1 / (result.scale || 1));
  ctx.lineWidth = 2 * (result.scale || 1);
  for (const staff of result.staves) {
    ctx.strokeStyle = "rgba(22, 163, 74, 0.6)";
    for (const line of staff.lines) {
      ctx.beginPath();
      ctx.moveTo(staff.x0, line.y);
      ctx.lineTo(staff.x1, line.y);
      ctx.stroke();
    }
    ctx.font = `bold ${Math.round(staff.spacing * 0.9)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    // Lowest notes first, so the names of a chord stack upwards without overlapping.
    const placed = [];
    for (const head of [...(staff.heads ?? [])].sort((a, b) => b.cy - a.cy)) {
      const size = staff.spacing;
      ctx.strokeStyle = "#2b7bbb";
      ctx.strokeRect(head.x0 - 2, head.cy - size / 2 - 2, head.x1 - head.x0 + 4, size + 4);
      ctx.fillStyle = "#2b7bbb";
      const below = placed.filter((x) => Math.abs(x - head.cx) < size).length;
      placed.push(head.cx);
      ctx.fillText(prettyName(head.note), head.cx, staff.top - size * (2.2 + below));
    }
    // Rests in a dashed box, named below the staff.
    ctx.setLineDash([4 * (result.scale || 1), 3 * (result.scale || 1)]);
    ctx.strokeStyle = ctx.fillStyle = "#2b7bbb";
    for (const rest of staff.rests ?? []) {
      ctx.strokeRect(rest.x0 - 2, rest.y0 - 2, rest.x1 - rest.x0 + 4, rest.y1 - rest.y0 + 4);
      ctx.fillText("rest", rest.cx, staff.bottom + staff.spacing * 2.6);
    }
    ctx.setLineDash([]);
  }
  ctx.restore();
}

$("#camera").addEventListener("change", (e) => e.target.files[0] && readImage(e.target.files[0]));
$("#file").addEventListener("change", (e) => e.target.files[0] && readImage(e.target.files[0]));
$("#sample").addEventListener("click", () => readImage("samples/sample.png"));
$("#sample-piano").addEventListener("click", () => readImage("samples/piano.png"));

// Drag and drop, and paste (Ctrl+V) of screenshots
const imagePanel = document.querySelector('[data-panel="image"]');
imagePanel.addEventListener("dragover", (e) => {
  e.preventDefault();
  imagePanel.classList.add("drop-target");
});
imagePanel.addEventListener("dragleave", () => imagePanel.classList.remove("drop-target"));
imagePanel.addEventListener("drop", (e) => {
  e.preventDefault();
  imagePanel.classList.remove("drop-target");
  const file = [...e.dataTransfer.files].find((f) => f.type.startsWith("image/"));
  if (file) readImage(file);
});
window.addEventListener("paste", (e) => {
  const item = [...(e.clipboardData?.items ?? [])].find((i) => i.type.startsWith("image/"));
  if (!item) return;
  document.querySelector('[data-tab="image"]').click();
  readImage(item.getAsFile());
});

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------
$("#tuning").addEventListener("change", (e) => setTuning(Number(e.target.value) || 440));
$("#sound").addEventListener("change", (e) => setSound(e.target.value));
// Older iPhones and iPads stay silent when the silent switch is on; newer ones are handled in audio.js.
$("#ios-hint").hidden = !(isAppleMobile && !navigator.audioSession);

// ---------------------------------------------------------------------------
// App: install button, offline support, start-up
// ---------------------------------------------------------------------------
let installPrompt = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installPrompt = e;
  $("#install").hidden = false;
});
$("#install").addEventListener("click", async () => {
  if (!installPrompt) return;
  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
  $("#install").hidden = true;
});

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("sw.js").catch((e) => console.warn("Offline mode not available:", e));
}

$("#version").textContent = VERSION === "dev" ? "development version" : `version ${VERSION}`;
updateScale();
restoreSaved();
render();
loadSharedNotes();
window.addEventListener("hashchange", loadSharedNotes);

/** Opened with a link that carries notes (see share.js): put them on the staff. */
function loadSharedNotes() {
  try {
    const shared = songFromLink(location.hash);
    if (!shared) return;
    if (shared.tempo) $("#tempo").value = shared.tempo;
    setSong(shared.song); // what was on the staff before can still be brought back with Undo
    showToast("These notes came with the link.");
  } catch (error) {
    console.warn(error);
    showToast("The notes in this link could not be read.");
  }
  history.replaceState(null, "", location.pathname + location.search); // a reload keeps your own changes
}
piano.scrollTo(60);
// The music font may still be loading on the first draw; draw again once it is ready.
document.fonts?.ready.then(render);
let resizeTimer;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(render, 150); // once the resizing stops
});

// Handy for exploring in the browser console: try  nsp.state.song
window.nsp = { state, render, setSong };
