// crop.js — pick the part of a picture to read, and turn it the right way up.
//
// After a photo or file is chosen, it is shown with a frame on top. Drag the
// frame's corners or edges (mouse or finger) to keep only the notes, or drag
// the middle to move it. ⟲ and ⟳ turn the picture a quarter turn. Then:
//
//   "✓ Read these notes" gives the part inside the frame,
//   "Read all" gives the whole (turned) picture.
//
// Usage:  const canvas = await showCrop(container, image);
//   image: anything a canvas can draw (an <img>, ImageBitmap, canvas).
//   The answer is a canvas with the chosen pixels, or null if the crop view was
//   closed without reading (hideCrop(), or showCrop() called again).

const MAX_SIDE = 2400; // bigger photos are made smaller first: enough to read, less memory
const MIN_SIZE = 0.05; // the frame is at least 5% of the picture wide and high

const open = new WeakMap(); // container → function that closes its crop view

/** Close the crop view in `container`, if one is open: its promise gives null. */
export function hideCrop(container) {
  open.get(container)?.(null);
}

/** Show `image` in `container` with a crop frame; resolves with the chosen canvas or null. */
export function showCrop(container, image) {
  hideCrop(container);
  return new Promise((resolve) => {
    let source = drawTurned(image, 0); // the picture as it is shown, already turned
    let rect = { x: 0, y: 0, w: 1, h: 1 }; // the frame, as fractions of the picture

    container.innerHTML = `
      <div class="crop-stage">
        <div class="crop-clip"><div class="crop-shade"></div></div>
        <div class="crop-box">
          ${["nw", "n", "ne", "e", "se", "s", "sw", "w"].map((e) => `<span class="crop-handle" data-edge="${e}"></span>`).join("")}
        </div>
      </div>
      <p class="hint">Drag the corners to keep only the notes you want.</p>
      <div class="toolbar crop-buttons">
        <button id="crop-left" type="button" aria-label="Turn left">⟲</button>
        <button id="crop-right" type="button" aria-label="Turn right">⟳</button>
        <button id="crop-all" type="button">Read all</button>
        <button id="crop-read" type="button" class="primary">✓ Read these notes</button>
      </div>`;
    const stage = container.querySelector(".crop-stage");
    const box = container.querySelector(".crop-box");
    const shade = container.querySelector(".crop-shade"); // darkens what is left out
    const clip = container.querySelector(".crop-clip");
    clip.prepend(source);
    container.hidden = false;

    const place = () => {
      for (const el of [box, shade]) {
        el.style.left = `${rect.x * 100}%`;
        el.style.top = `${rect.y * 100}%`;
        el.style.width = `${rect.w * 100}%`;
        el.style.height = `${rect.h * 100}%`;
      }
    };
    place();

    const finish = (answer) => {
      if (answer !== source) source.width = source.height = 0; // let go of its memory now (phones have little)
      open.delete(container);
      container.hidden = true;
      container.innerHTML = "";
      resolve(answer);
    };
    open.set(container, finish);

    const turn = (quarter) => {
      const before = source;
      source = drawTurned(before, quarter);
      before.replaceWith(source);
      before.width = before.height = 0; // let go of its memory now
      // The frame turns with the picture.
      const { x, y, w, h } = rect;
      rect = quarter > 0 ? { x: 1 - y - h, y: x, w: h, h: w } : { x: y, y: 1 - x - w, w: h, h: w };
      place();
    };
    container.querySelector("#crop-left").addEventListener("click", () => turn(-1));
    container.querySelector("#crop-right").addEventListener("click", () => turn(1));
    container.querySelector("#crop-all").addEventListener("click", () => finish(source));
    container.querySelector("#crop-read").addEventListener("click", () => finish(cut(source, rect)));

    // Dragging: a handle moves its edges, the middle of the frame moves the whole frame.
    let drag = null;
    box.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      box.setPointerCapture(event.pointerId);
      const edge = event.target.dataset.edge ?? "move";
      drag = { edge, x: event.clientX, y: event.clientY, start: { ...rect }, size: stage.getBoundingClientRect() };
    });
    box.addEventListener("pointermove", (event) => {
      if (!drag) return;
      const dx = (event.clientX - drag.x) / drag.size.width;
      const dy = (event.clientY - drag.y) / drag.size.height;
      rect = moved(drag.start, drag.edge, dx, dy);
      place();
    });
    const stop = () => (drag = null);
    box.addEventListener("pointerup", stop);
    box.addEventListener("pointercancel", stop);
  });
}

/** The frame `start` after dragging `edge` ("n", "se", "move"…) by dx, dy (fractions). */
function moved(start, edge, dx, dy) {
  let left = start.x, top = start.y, right = start.x + start.w, bottom = start.y + start.h;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  if (edge === "move") {
    const x = clamp(left + dx, 0, 1 - start.w);
    const y = clamp(top + dy, 0, 1 - start.h);
    return { x, y, w: start.w, h: start.h };
  }
  if (edge.includes("w")) left = clamp(left + dx, 0, right - MIN_SIZE);
  if (edge.includes("e")) right = clamp(right + dx, left + MIN_SIZE, 1);
  if (edge.includes("n")) top = clamp(top + dy, 0, bottom - MIN_SIZE);
  if (edge.includes("s")) bottom = clamp(bottom + dy, top + MIN_SIZE, 1);
  return { x: left, y: top, w: right - left, h: bottom - top };
}

/** A canvas with `image` turned by `quarter` quarter turns (1 = clockwise, -1 = back, 0 = none). */
function drawTurned(image, quarter) {
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
  const w = Math.round(image.width * scale);
  const h = Math.round(image.height * scale);
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = quarter ? [h, w] : [w, h];
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "white"; // a see-through picture is read on white paper
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((quarter * Math.PI) / 2);
  ctx.drawImage(image, -w / 2, -h / 2, w, h);
  return canvas;
}

/** A new canvas with the part of `canvas` inside `rect` (fractions). */
function cut(canvas, rect) {
  const x = Math.round(rect.x * canvas.width), y = Math.round(rect.y * canvas.height);
  const w = Math.max(1, Math.round(rect.w * canvas.width)), h = Math.max(1, Math.round(rect.h * canvas.height));
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  out.getContext("2d").drawImage(canvas, x, y, w, h, 0, 0, w, h);
  return out;
}
