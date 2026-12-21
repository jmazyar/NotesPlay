// main.js — connects the page (buttons, tabs, piano, staff) to the music code.
import {
  SCALES, ROOTS, buildScale, stepPattern, spellMidi, toMidi, pitchClass,
  detectScales, prettyName, fromMidi,
} from "./music.js";
import { playNote, playSequence, stop, setTuning } from "./audio.js";
import { drawStaff } from "./staff.js";
import { createPiano } from "./piano.js";
import { recognize } from "./omr.js";
import { VERSION } from "./version.js";

const $ = (selector) => document.querySelector(selector);

// ---------------------------------------------------------------------------
// State: the notes on the staff. Each event is a chord: an array of notes.
// ---------------------------------------------------------------------------
const state = {
  events: [],
  highlight: -1,
  duration: "q",
  scaleNotes: [],
};

function render() {
  drawStaff($("#staff"), state.events, {
    clef: $("#clef").value,
    highlight: state.highlight,
    showNames: $("#names").checked,
  });
  const notes = state.events.flat();
  const guesses = detectScales(notes);
  $("#scale-guess").textContent = guesses.length
    ? `These notes fit: ${guesses.map((g) => g.name).join(" · ")}`
    : notes.length ? "" : "No notes yet: play the keyboard, pick a scale, or read an image.";
}

/** Choose the clef that suits the notes: bass when most notes are below middle C. */
function chooseClef(events) {
  const midis = events.flat().map(toMidi);
  if (midis.length === 0) return;
  const low = midis.filter((m) => m < 60).length;
  $("#clef").value = low > midis.length / 2 ? "bass" : "treble";
}

function setEvents(events) {
  stop();
  state.events = events;
  state.highlight = -1;
  render();
}

// ---------------------------------------------------------------------------
// Toolbar: play, stop, undo, clear
// ---------------------------------------------------------------------------
$("#play").addEventListener("click", () => {
  if (state.events.length === 0) return;
  playSequence(state.events, {
    bpm: Number($("#tempo").value) || 100,
    onStep: (i) => {
      state.highlight = i;
      render();
      for (const note of state.events[i]) piano.flash(toMidi(note), 300);
    },
    onDone: () => {
      state.highlight = -1;
      render();
    },
  });
});
$("#stop").addEventListener("click", () => {
  stop();
  state.highlight = -1;
  render();
});
$("#undo").addEventListener("click", () => setEvents(state.events.slice(0, -1)));
$("#clear").addEventListener("click", () => setEvents([]));
$("#clef").addEventListener("change", render);
$("#names").addEventListener("change", render);
$("#tuning").addEventListener("change", (e) => setTuning(Number(e.target.value) || 440));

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
    const note = spellMidi(midi, state.scaleNotes, state.duration);
    playNote(note, 0.6);
    if ($("#write").checked) {
      state.events.push([note]);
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
  chooseClef(notes.map((n) => [n]));
  setEvents(notes.map((n) => [n]));
});
$("#scale-play").addEventListener("click", () => {
  const events = currentScale().map((n) => [n]);
  state.highlight = -1; // a running "Play" of the staff is stopped by this
  render();
  playSequence(events, {
    bpm: Number($("#tempo").value) || 100,
    onStep: (i) => piano.flash(toMidi(events[i][0]), 300),
  });
});

// ---------------------------------------------------------------------------
// Image tab: photo or file → notes
// ---------------------------------------------------------------------------
const status = $("#image-status");

function showStatus(text, isError = false) {
  status.textContent = text;
  status.classList.toggle("error", isError);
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

    await new Promise((r) => setTimeout(r, 20)); // let the page show the status first
    const result = recognize(ctx.getImageData(0, 0, canvas.width, canvas.height), { clef: $("#image-clef").value });
    drawOverlay(ctx, result);
    showStatus(result.message, result.events.length === 0);
    if (result.events.length) {
      $("#clef").value = result.staves[0].clef;
      setEvents(result.events);
    }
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
    for (const head of staff.heads) {
      const size = staff.spacing;
      ctx.strokeStyle = "#2563eb";
      ctx.strokeRect(head.x0 - 2, head.cy - size / 2 - 2, head.x1 - head.x0 + 4, size + 4);
      ctx.fillStyle = "#2563eb";
      ctx.fillText(prettyName(head.note), head.cx, staff.top - staff.spacing * 2.2);
    }
  }
  ctx.restore();
}

$("#camera").addEventListener("change", (e) => e.target.files[0] && readImage(e.target.files[0]));
$("#file").addEventListener("change", (e) => e.target.files[0] && readImage(e.target.files[0]));
$("#sample").addEventListener("click", () => readImage("samples/sample.png"));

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
  const item = [...e.clipboardData.items].find((i) => i.type.startsWith("image/"));
  if (!item) return;
  document.querySelector('[data-tab="image"]').click();
  readImage(item.getAsFile());
});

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

// Handy for exploring in the browser console: try  nsp.state.events
window.nsp = { state, render, setEvents, fromMidi };
