// image-tab.js — the Image tab: a photo, file, screenshot or sample picture → notes on the staff.
// The picture is cropped and turned first (crop.js), then read by omr.js in a background worker.
import { prettyName } from "./music.js";
import { isEmpty } from "./song.js";
import { showCrop, hideCrop } from "./crop.js";
import { $ } from "./app.js";
import { setSong } from "./sheet.js";

function showStatus(text, isError = false) {
  const status = $("#image-status");
  status.textContent = text;
  status.classList.toggle("error", isError);
}

// The recognizer runs in a background "worker", so the page does not freeze.
// If the browser cannot start one, it runs here instead.
let worker = null; // false: no worker possible
let requestId = 0;
const waiting = new Map(); // request id → { resolve, reject }

/** readPixels() gives the picture's ImageData; it may be called twice (see below). */
async function recognizeImage(readPixels, options) {
  if (worker !== false) {
    try {
      worker ??= startWorker();
      const { width, height, data } = readPixels();
      return await new Promise((resolve, reject) => {
        const id = ++requestId;
        waiting.set(id, { resolve, reject });
        // The pixels (megabytes for a photo) are handed over, not copied.
        worker.postMessage({ id, image: { width, height, data }, options }, [data.buffer]);
      });
    } catch (error) {
      if (worker && !error.workerFailed) throw error; // the worker runs, but the picture could not be read
      console.warn("Reading in the background is not possible, reading here instead:", error);
      worker = false;
    }
  }
  const { recognize } = await import("./omr.js");
  return recognize(readPixels(), options); // fresh pixels: the first ones went to the worker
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
/** Read a picture (a URL, a file, or a cropped canvas) and put its notes on the staff. */
async function readImage(source) {
  const mine = ++reading;
  hideCrop($("#crop"));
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

    const result = await recognizeImage(() => ctx.getImageData(0, 0, canvas.width, canvas.height), {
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
  if (source instanceof HTMLCanvasElement) return Promise.resolve(source); // already cropped and turned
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
  const scale = result.scale || 1;
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.rotate(((result.angle || 0) * Math.PI) / 180);
  ctx.translate(-width / 2, -height / 2);
  ctx.scale(1 / scale, 1 / scale);
  ctx.lineWidth = 2 * scale;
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
    ctx.strokeStyle = ctx.fillStyle = "#2b7bbb";
    // Lowest notes first, so the names of a chord stack upwards without overlapping.
    const size = staff.spacing;
    const placed = [];
    for (const head of [...(staff.heads ?? [])].sort((a, b) => b.cy - a.cy)) {
      ctx.strokeRect(head.x0 - 2, head.cy - size / 2 - 2, head.x1 - head.x0 + 4, size + 4);
      const below = placed.filter((x) => Math.abs(x - head.cx) < size).length;
      placed.push(head.cx);
      ctx.fillText(prettyName(head.note), head.cx, staff.top - size * (2.2 + below));
    }
    // Rests in a dashed box, named below the staff.
    ctx.setLineDash([4 * scale, 3 * scale]);
    for (const rest of staff.rests ?? []) {
      ctx.strokeRect(rest.x0 - 2, rest.y0 - 2, rest.x1 - rest.x0 + 4, rest.y1 - rest.y0 + 4);
      ctx.fillText("rest", rest.cx, staff.bottom + size * 2.6);
    }
    ctx.setLineDash([]);
  }
  ctx.restore();
}

/** A picture of the user's own: first crop and turn it (see crop.js), then read it. */
async function chooseImage(file) {
  const mine = ++reading; // a picture still being read is not shown any more
  try {
    const img = await loadImage(file);
    if (mine !== reading) return;
    $("#image-canvas").hidden = true;
    showStatus("");
    const picked = await showCrop($("#crop"), img);
    if (picked && mine === reading) readImage(picked);
  } catch (error) {
    console.error(error);
    if (mine === reading) showStatus("Could not open this image.", true);
  }
}

export function setUpImageTab() {
  for (const id of ["#camera", "#file"]) {
    $(id).addEventListener("change", (e) => {
      const file = e.target.files[0];
      e.target.value = ""; // so choosing the same picture again is noticed too
      if (file) chooseImage(file);
    });
  }
  // Sample pictures: each button reads the picture it shows (or the one named by data-sample).
  for (const button of document.querySelectorAll("button.sample")) {
    button.addEventListener("click", () => readImage(button.dataset.sample ?? button.querySelector("img").getAttribute("src")));
  }

  // Drag and drop, and paste (Ctrl+V) of screenshots
  const panel = $('[data-panel="image"]');
  panel.addEventListener("dragover", (e) => {
    e.preventDefault();
    panel.classList.add("drop-target");
  });
  panel.addEventListener("dragleave", () => panel.classList.remove("drop-target"));
  panel.addEventListener("drop", (e) => {
    e.preventDefault();
    panel.classList.remove("drop-target");
    const file = [...e.dataTransfer.files].find((f) => f.type.startsWith("image/"));
    if (file) chooseImage(file);
  });
  window.addEventListener("paste", (e) => {
    const item = [...(e.clipboardData?.items ?? [])].find((i) => i.type.startsWith("image/"));
    if (!item) return;
    $('[data-tab="image"]').click();
    chooseImage(item.getAsFile());
  });
}
