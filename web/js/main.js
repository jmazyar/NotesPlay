// main.js — connects the page (buttons, tabs, piano, staff) to the music code.
import {
  SCALES, ROOTS, LETTERS, DURATIONS, baseDuration, isDotted, withDot, buildScale, stepPattern, spellMidi, toMidi, pitchClass,
  detectScales, prettyName,
} from "./music.js";
import { emptySong, songFromNotes, allNotes, timeline, isEmpty } from "./song.js";
import { playNote, playSong, stop, setTuning, setSound, isAppleMobile } from "./audio.js";
import { drawStaff } from "./staff.js";
import { SONGS, songFromText } from "./songs.js";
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
};

/** The part that new notes go to: the one with the selected note, or the first. */
const activePart = () => state.song.parts[state.selected?.part ?? 0];
const selectedEvent = () => state.selected && state.song.parts[state.selected.part].events[state.selected.index];

function render() {
  drawStaff($("#staff"), state.song, {
    highlight: state.highlight,
    selected: state.selected,
    showNames: $("#names").checked,
    onSelect: select,
    onAdd: addAt,
  });
  $("#clef").value = activePart().clef;

  const notes = allNotes(state.song);
  const guesses = detectScales(notes);
  $("#scale-guess").textContent = guesses.length
    ? `These notes fit: ${guesses.map((g) => g.name).join(" · ")}`
    : isEmpty(state.song) ? "No notes yet: tap the staff, play the piano, pick a song or scale, or read an image." : "";
  renderEditBar();
}

function setSong(song) {
  stop();
  state.song = song;
  state.highlight = -1;
  state.selected = null;
  render();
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
  const steps = timeline(state.song);
  playSong(state.song, {
    bpm: bpm(),
    onStep: (i) => {
      state.highlight = i;
      render();
      keepInView($("#staff .playing"));
      for (const { event } of steps[i].items) for (const note of event.notes) piano.flash(toMidi(note), 300);
    },
    onDone: () => {
      state.highlight = -1;
      render();
    },
  });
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

$("#stop").addEventListener("click", () => {
  stop();
  state.highlight = -1;
  render();
});
$("#undo").addEventListener("click", () => {
  activePart().events.pop();
  state.selected = null;
  render();
});
$("#clear").addEventListener("click", () => setSong(emptySong(activePart().clef)));
$("#clef").addEventListener("change", (e) => {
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
  state.song.parts[part].events.splice(index, 0, { notes: [note], duration: newLength() });
  state.selected = null;
  render();
  playNote(note, 0.5);
}

function renderEditBar() {
  const event = selectedEvent();
  $("#edit-bar").hidden = !event;
  $("#edit-hint").hidden = !!event;
  if (!event) return;
  const what = event.notes.length ? event.notes.map((n) => prettyName(n)).join(" + ") : "Rest";
  $("#edit-label").textContent = `${what} · ${DURATIONS[event.duration].label.toLowerCase()}`;
  for (const b of document.querySelectorAll("#edit-bar [data-length]")) {
    b.classList.toggle("selected", b.dataset.length === baseDuration(event.duration));
  }
  $('#edit-bar [data-edit="dot"]').setAttribute("aria-pressed", isDotted(event.duration));
}

/** Move a note one step up or down the staff (C → D → E …). Sharps and flats are removed. */
function moveStep(note, direction) {
  const d = note.octave * 7 + LETTERS.indexOf(note.letter) + direction;
  return { ...note, letter: LETTERS[((d % 7) + 7) % 7], octave: Math.floor(d / 7), accidental: "" };
}

function edit(action) {
  const event = selectedEvent();
  if (!event) return;
  const part = state.song.parts[state.selected.part];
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
    playNote(note);
    const event = selectedEvent();
    if (event) {
      // Replace the selected note, then select the next one: handy for fixing a picture's notes.
      event.notes = [note];
      const part = state.song.parts[state.selected.part];
      state.selected = state.selected.index + 1 < part.events.length ? { ...state.selected, index: state.selected.index + 1 } : null;
      render();
    } else if ($("#write").checked) {
      activePart().events.push({ notes: [note], duration: newLength() });
      render();
    }
  },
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
  state.highlight = -1; // a running "Play" of the staff is stopped by this
  render();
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
// If the browser cannot do that, it runs here instead.
let worker = null;
let requestId = 0;
async function recognizeImage(image, options) {
  try {
    worker ??= new Worker("js/omr-worker.js", { type: "module" });
    return await new Promise((resolve, reject) => {
      const id = ++requestId;
      worker.onmessage = ({ data }) => data.id === id && (data.error ? reject(new Error(data.error)) : resolve(data.result));
      worker.onerror = (e) => reject(e);
      worker.postMessage({ id, image, options });
    });
  } catch (error) {
    console.warn("Reading in the background failed, reading here instead:", error);
    worker = null;
    const { recognize } = await import("./omr.js");
    return recognize(image, options);
  }
}

async function readImage(source) {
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
    drawOverlay(ctx, result);
    const found = !isEmpty(result.song) && result.song.parts.length > 0;
    showStatus(result.message, !found);
    if (found) setSong(result.song);
  } catch (error) {
    console.error(error);
    showStatus("Could not read this image.", true);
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

/** Show what was found: staff lines in green, note heads in blue with their names. */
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
render();
piano.scrollTo(60);
// The music font may still be loading on the first draw; draw again once it is ready.
document.fonts?.ready.then(render);
window.addEventListener("resize", () => {
  clearTimeout(window._resizeTimer);
  window._resizeTimer = setTimeout(render, 150);
});

// Handy for exploring in the browser console: try  nsp.state.song
window.nsp = { state, render, setSong };
