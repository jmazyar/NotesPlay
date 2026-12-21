// omr.js — Optical Music Recognition: finds notes in a picture of sheet music.
//
// It runs completely in the browser, in plain JavaScript, without libraries.
// It works best on clean, straight images (screenshots, scans, careful photos)
// of printed melodies or simple chords. The steps:
//
//   1. Straighten the picture if it is a little tilted, resize it so the staff
//      lines are ~20 pixels apart, and make it black and white ("ink" or "paper").
//   2. Find the 5 staff lines: rows that are almost completely ink.
//   3. Fill the small white holes inside hollow notes (half and whole notes).
//   4. Erase the staff lines, but keep anything that crosses them.
//   5. "Open" the picture with a round brush: thin things (stems, ledger lines,
//      sharps, text) disappear, round fat things (note heads) stay.
//   6. Every blob that is note-head sized is a note. Its height on the staff
//      gives its pitch; hollow or filled, stem, flag and a dot after it give its length;
//      a sharp, flat or natural just left of it, or the key signature, changes it.
//
// The input is an ImageData-like object { width, height, data } (RGBA bytes),
// which is what canvas.getContext("2d").getImageData() gives you.

import { LETTERS } from "./music.js";
import { padParts } from "./song.js";

const TARGET_SPACING = 20; // pixels between staff lines after resizing

/**
 * Find the notes in an image.
 * options.clef: "auto", "treble" or "bass"
 * Returns { song, staves, message, scale, angle }
 *   song:   the notes found, as a song (see song.js). Staves joined by a line at
 *           their left edge (like piano music) are parts that play together.
 *   staves: what was found, to draw on the picture (positions are multiplied by
 *           `scale`, after turning the picture by `angle` degrees)
 */
export function recognize(image, { clef = "auto", debug = false } = {}) {
  let gray = toGray(image);
  let ink = binarize(gray, image.width, image.height);
  const angle = findTilt(ink, image.width, image.height);
  if (angle !== 0) {
    gray = rotate(gray, image.width, image.height, angle);
    ink = binarize(gray, image.width, image.height);
  }
  const first = groupIntoStaves(findStaffLines(ink, image.width, image.height));
  let scale = 1;
  if (first.length) {
    const spacing = median(first.map((s) => s.spacing));
    if (Math.abs(spacing - TARGET_SPACING) > 3) scale = TARGET_SPACING / spacing;
  }
  const picture = scale === 1 ? { gray, ink, width: image.width, height: image.height } : resize(gray, image.width, image.height, scale);
  const result = recognizeGray(picture, clef, debug);
  result.scale = picture.width / image.width;
  result.angle = angle; // degrees the picture was turned to straighten it
  return result;
}

function recognizeGray({ gray, ink: knownInk, width: w, height: h }, clef, debug) {
  const ink = knownInk ?? binarize(gray, w, h);

  // --- 2. staff lines -------------------------------------------------------
  const staves = groupIntoStaves(findStaffLines(ink, w, h));
  if (staves.length === 0) {
    return { song: { parts: [] }, staves: [], message: "No staff found. Try a sharper, straighter picture that shows all 5 staff lines." };
  }
  const spacing = median(staves.map((s) => s.spacing));

  // --- 3. fill holes of hollow notes -----------------------------------------
  // Small holes only: the gaps between two staff lines are bigger.
  const clean = ink.slice();
  const holes = fillSmallHoles(clean, w, h, 0.7 * spacing * spacing, 0.8 * spacing);

  // --- 4. erase staff lines --------------------------------------------------
  for (const staff of staves) {
    staff.x0 = staffLeft(ink, w, staff);
    staff.x1 = staffRight(ink, w, staff);
    eraseStaffLines(clean, w, h, staff);
  }

  // --- 5. open with a round brush: keep only fat shapes ----------------------
  const opened = openRound(clean, w, h, spacing * 0.36);

  // --- 6. note heads ---------------------------------------------------------
  const page = { img: clean, ink, holes, opened, w, h };
  const shapes = components(clean, w, h); // whole symbols: clefs, accidentals
  const blobs = components(opened, w, h); // fat parts: note heads

  for (const staff of staves) {
    const s = staff.spacing;
    const clefShape = findClef(shapes, staff);
    staff.startX = clefShape ? clefShape.x1 + 1 : staff.x0 + s;
    staff.clef = clef !== "auto" ? clef : !clefShape || clefShape.y1 - clefShape.y0 + 1 >= 5 * s ? "treble" : "bass";

    const heads = [];
    for (const b of blobs) {
      const bw = b.x1 - b.x0 + 1;
      const bh = b.y1 - b.y0 + 1;
      const cx = (b.x0 + b.x1) / 2;
      if (cx < staff.startX || cx > staff.x1 + s) continue;
      if (bw < 0.75 * s || bw > 2 * s) continue; // wrong width for a note head
      if (bh < 0.55 * s || bh > 4.6 * s) continue; // wrong height
      if (b.area / (bw * bh) < 0.5) continue; // not solid enough

      // Heads stacked in a chord touch each other: split the blob by height.
      // Each part must be as wide as a head (a stem with a flag is narrower).
      const count = Math.max(1, Math.round(bh / s));
      if (count > 1 && bh / count > 1.4 * s) continue;
      for (let i = 0; i < count; i++) {
        const cy = count === 1 ? (b.y0 + b.y1) / 2 : b.y0 + (bh / count) * (i + 0.5);
        if (count > 1 && widestRow(opened, w, b, cy - s / 2, cy + s / 2) < 0.8 * bw) continue;
        const step = Math.round((staff.bottom - cy) / (s / 2)); // 0 = bottom line, 1 = space above, ...
        if (step < -7 || step > 15) continue; // too far from this staff
        if (!hasNeededLedgerLines(page, staff, step, cx, bw)) continue;
        heads.push({ x0: b.x0, x1: b.x1, cx, cy, w: bw, step });
      }
    }

    for (const head of heads) head.stem = findStem(page, head, s);
    const notes = heads.filter((head) => {
      // A sharp or natural has long strokes on both sides of its middle: not a note.
      if (head.stem?.bothSides) return false;
      // A flat looks like a tiny note whose stem is on the left and goes up: not a note.
      if (head.stem && head.stem.side === "left" && head.stem.up) return false;
      // The flag of an eighth note whose stem goes up hangs from the top of the stem and
      // can look like a head there. It shares its stem with the real note far below.
      return !isFlagOf(head, heads, s);
    });

    // Accidentals just left of each head, and the key signature after the clef
    // (it ends where the first note, or the first note's own accidental, starts).
    for (const head of notes) head.accidental = findAccidental(page, head, s, staff.startX);
    notes.sort((a, b) => a.cx - b.cx || b.cy - a.cy);
    const first = notes[0];
    const keyEnd = !first ? staff.x1 : first.accidental ? first.x0 - 1.8 * s : first.x0;
    staff.key = readKeySignature(page, staff, keyEnd);
    for (const head of notes) {
      const base = noteForStep(head.step, staff.clef);
      const accidental = head.accidental ?? staff.key[base.letter] ?? "";
      const hollow = isHollow(page, head, s);
      const flag = head.stem && hasFlagOrBeam(page, head.stem, s);
      head.duration = hollow ? (head.stem ? "h" : "w") : flag ? "8" : "q";
      if (hasDot(page, head, s)) head.duration += "."; // dotted: one and a half times as long
      head.note = { ...base, accidental: accidental === "n" ? "" : accidental, duration: head.duration };
    }

    // Heads at (almost) the same x are played together as a chord.
    staff.heads = notes;
    staff.events = [];
    let chord = null;
    for (const head of notes) {
      if (chord && Math.abs(head.cx - chord.cx) < 0.6 * s) {
        chord.event.notes.push(head.note);
        // In a chord, one dotted head (the others' dots may touch the heads) makes it all dotted.
        if (head.duration.endsWith(".") && !chord.event.duration.endsWith(".")) chord.event.duration += ".";
      } else {
        chord = { cx: head.cx, event: { notes: [head.note], duration: head.duration } };
        staff.events.push(chord.event);
      }
    }
  }

  // --- 7. staves played together ---------------------------------------------
  // Staves joined by a line at their left edge form one "system" (like the two
  // hands of piano music). The 1st staff of every system is part 1, and so on.
  const systems = [];
  staves.forEach((staff, i) => {
    if (i > 0 && joined(ink, w, staves[i - 1], staff)) systems.at(-1).push(staff);
    else systems.push([staff]);
  });
  const partCount = Math.max(...systems.map((sys) => sys.length));
  const parts = Array.from({ length: partCount }, (_, p) => ({
    clef: systems.find((sys) => sys[p])?.[p].clef ?? "treble",
    events: [],
  }));
  for (const system of systems) {
    padParts(parts); // every system starts at the same time in all parts
    parts.forEach((part, p) => part.events.push(...(system[p]?.events ?? [])));
  }
  padParts(parts);
  // Rests only at the very end are not needed.
  for (const part of parts) while (part.events.length && part.events.at(-1).notes.length === 0) part.events.pop();

  const count = staves.reduce((n, st) => n + st.events.length, 0);
  const message = count
    ? `Found ${count} note${count === 1 ? "" : "s"} on ${staves.length} staff line${staves.length === 1 ? "" : "s"}` +
      (partCount > 1 ? `, played as ${partCount} parts together.` : ".")
    : "Found the staff, but no notes on it.";
  return { song: { parts }, staves, message, debug: debug ? { w, h, ink, clean, opened, holes, shapes, blobs } : undefined };
}

/** Are two staves joined by a vertical line at their left edge (a piano "system")? */
function joined(ink, w, upper, lower) {
  const x0 = Math.min(upper.x0, lower.x0);
  const y0 = Math.round(upper.bottom), y1 = Math.round(lower.top);
  for (let x = Math.max(0, x0 - 2); x <= x0 + 3; x++) {
    let n = 0;
    for (let y = y0; y <= y1; y++) n += ink[y * w + x];
    if (n >= 0.95 * (y1 - y0 + 1)) return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Pitch
// ---------------------------------------------------------------------------

// The note on the bottom line of each clef, as "diatonic number" = octave × 7 + letter index.
const BOTTOM_LINE = { treble: 4 * 7 + 2 /* E4 */, bass: 2 * 7 + 4 /* G2 */ };

function noteForStep(step, clef) {
  const d = BOTTOM_LINE[clef] + step;
  return { letter: LETTERS[((d % 7) + 7) % 7], accidental: "", octave: Math.floor(d / 7) };
}

// ---------------------------------------------------------------------------
// Image basics
// ---------------------------------------------------------------------------

function toGray({ width, height, data }) {
  const gray = new Float32Array(width * height);
  for (let i = 0, p = 0; i < gray.length; i++, p += 4) {
    const a = data[p + 3] / 255; // transparent pixels count as white paper
    const g = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
    gray[i] = g * a + 255 * (1 - a);
  }
  return gray;
}

/**
 * How many degrees the staff lines are tilted (between -5 and 5).
 * For each angle we count the ink along slanted rows: at the right angle the
 * staff lines fall into very few rows, so the counts are "peaky".
 */
function findTilt(ink, w, h) {
  const points = [];
  const step = Math.max(1, Math.round(Math.sqrt((w * h) / 400000))); // sample big pictures
  for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) if (ink[y * w + x]) points.push(x, y);
  const peakiness = (degrees) => {
    const t = Math.tan((degrees * Math.PI) / 180);
    const rows = new Float64Array(h + w);
    for (let i = 0; i < points.length; i += 2) {
      const r = Math.round(points[i + 1] - points[i] * t + w * 0.1);
      if (r >= 0 && r < rows.length) rows[r]++;
    }
    let sum = 0;
    for (const v of rows) sum += v * v;
    return sum;
  };
  let best = 0, bestScore = peakiness(0) * 1.02; // prefer "not tilted" when it is close
  for (let a = -5; a <= 5.001; a += 0.25) {
    const score = peakiness(a);
    if (score > bestScore) { best = a; bestScore = score; }
  }
  // Fine-tune around the best angle.
  for (let a = best - 0.2; a <= best + 0.2001; a += 0.05) {
    const score = peakiness(a);
    if (score > bestScore) { best = a; bestScore = score; }
  }
  return Math.abs(best) < 0.1 ? 0 : best;
}

/** Turn a grayscale picture by -degrees around its centre (so a tilt of `degrees` becomes level). */
function rotate(gray, w, h, degrees) {
  const t = (degrees * Math.PI) / 180;
  const cos = Math.cos(t), sin = Math.sin(t);
  const cx = w / 2, cy = h / 2;
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      // Where does this pixel come from in the tilted picture?
      const sx = cos * (x - cx) - sin * (y - cy) + cx;
      const sy = sin * (x - cx) + cos * (y - cy) + cy;
      const x0 = Math.floor(sx), y0 = Math.floor(sy);
      if (x0 < 0 || y0 < 0 || x0 >= w - 1 || y0 >= h - 1) { out[y * w + x] = 255; continue; }
      const fx = sx - x0, fy = sy - y0, i = y0 * w + x0;
      out[y * w + x] = (gray[i] * (1 - fx) + gray[i + 1] * fx) * (1 - fy) + (gray[i + w] * (1 - fx) + gray[i + w + 1] * fx) * fy;
    }
  return out;
}

/** Resize a grayscale picture by `factor` (smooth, "bilinear"). At most ~6 million pixels. */
function resize(gray, w, h, factor) {
  factor = Math.min(factor, Math.sqrt(6e6 / (w * h)));
  const W = Math.max(1, Math.round(w * factor));
  const H = Math.max(1, Math.round(h * factor));
  const out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const sy = Math.min(h - 1, Math.max(0, (y + 0.5) / factor - 0.5));
    const y0 = Math.floor(sy), y1 = Math.min(h - 1, y0 + 1), fy = sy - y0;
    for (let x = 0; x < W; x++) {
      const sx = Math.min(w - 1, Math.max(0, (x + 0.5) / factor - 0.5));
      const x0 = Math.floor(sx), x1 = Math.min(w - 1, x0 + 1), fx = sx - x0;
      const top = gray[y0 * w + x0] * (1 - fx) + gray[y0 * w + x1] * fx;
      const bottom = gray[y1 * w + x0] * (1 - fx) + gray[y1 * w + x1] * fx;
      out[y * W + x] = top * (1 - fy) + bottom * fy;
    }
  }
  return { gray: out, width: W, height: H };
}

/** Ink (1) where a pixel is clearly darker than its neighbourhood — copes with uneven light in photos. */
function binarize(gray, w, h) {
  const sum = integral(gray, w, h);
  const r = Math.max(15, Math.round(Math.min(w, h) / 16));
  const ink = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const mean = boxMean(sum, w, h, x, y, r);
      const g = gray[y * w + x];
      ink[y * w + x] = g < 70 || (g < mean * 0.82 && g < 200) ? 1 : 0;
    }
  }
  return ink;
}

function integral(values, w, h) {
  const sum = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += values[y * w + x];
      sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + row;
    }
  }
  return sum;
}

function boxMean(sum, w, h, x, y, r) {
  const x0 = Math.max(0, x - r), y0 = Math.max(0, y - r);
  const x1 = Math.min(w - 1, x + r), y1 = Math.min(h - 1, y + r);
  const W = w + 1;
  const total = sum[(y1 + 1) * W + x1 + 1] - sum[y0 * W + x1 + 1] - sum[(y1 + 1) * W + x0] + sum[y0 * W + x0];
  return total / ((x1 - x0 + 1) * (y1 - y0 + 1));
}

function median(values) {
  const v = [...values].sort((a, b) => a - b);
  return v[Math.floor(v.length / 2)];
}

/** Number of ink pixels in a box. */
function countInk({ img, w, h }, x0, y0, x1, y1) {
  let n = 0;
  for (let y = Math.max(0, Math.round(y0)); y <= Math.min(h - 1, Math.round(y1)); y++)
    for (let x = Math.max(0, Math.round(x0)); x <= Math.min(w - 1, Math.round(x1)); x++) n += img[y * w + x];
  return n;
}

// ---------------------------------------------------------------------------
// Staff lines
// ---------------------------------------------------------------------------

function findStaffLines(ink, w, h) {
  const counts = new Array(h).fill(0);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) counts[y] += ink[y * w + x];
  const threshold = Math.max(...counts) * 0.45;

  const lines = [];
  for (let y = 0; y < h; y++) {
    if (counts[y] < threshold) continue;
    const last = lines[lines.length - 1];
    if (last && y - last.bottom <= 1) last.bottom = y;
    else lines.push({ top: y, bottom: y });
  }
  for (const line of lines) line.y = (line.top + line.bottom) / 2;
  return lines;
}

/** Five lines in a row with (nearly) equal gaps make a staff. */
function groupIntoStaves(lines) {
  const staves = [];
  for (let i = 0; i + 4 < lines.length; ) {
    const five = lines.slice(i, i + 5);
    const gaps = five.slice(1).map((l, k) => l.y - five[k].y);
    const m = median(gaps);
    const thickness = Math.max(...five.map((l) => l.bottom - l.top + 1));
    const even = gaps.every((g) => Math.abs(g - m) <= 0.2 * m + 1);
    if (even && m > 2.5 * thickness && m >= 5) {
      staves.push({ lines: five, top: five[0].y, bottom: five[4].y, spacing: (five[4].y - five[0].y) / 4, thickness });
      i += 5;
    } else {
      i++;
    }
  }
  return staves;
}

function lineColumnHasInk(ink, w, line, x) {
  for (let y = line.top; y <= line.bottom; y++) if (ink[y * w + x]) return true;
  return false;
}

/** Where the staff starts: the first column where all 5 lines have ink. */
function staffLeft(ink, w, staff) {
  for (let x = 0; x < w; x++) if (staff.lines.every((l) => lineColumnHasInk(ink, w, l, x))) return x;
  return 0;
}

function staffRight(ink, w, staff) {
  for (let x = w - 1; x >= 0; x--) if (staff.lines.every((l) => lineColumnHasInk(ink, w, l, x))) return x;
  return w - 1;
}

/** Erase line pixels, except where something (a note, a stem, a clef) crosses the line. */
function eraseStaffLines(img, w, h, staff) {
  const pad = 2;
  for (const line of staff.lines) {
    const above = line.top - pad, below = line.bottom + pad;
    for (let x = staff.x0; x <= staff.x1; x++) {
      const inkAbove = above >= 0 && img[above * w + x];
      const inkBelow = below < h && img[below * w + x];
      if (inkAbove || inkBelow) continue;
      for (let y = line.top; y <= line.bottom; y++) img[y * w + x] = 0;
    }
  }
}

// ---------------------------------------------------------------------------
// Shapes
// ---------------------------------------------------------------------------

/** Turn small enclosed white areas into ink. Returns a mask of what was filled. */
function fillSmallHoles(img, w, h, maxArea, maxHeight) {
  const seen = new Uint8Array(w * h);
  const filledMask = new Uint8Array(w * h);
  const stack = [];
  const region = [];
  for (let start = 0; start < w * h; start++) {
    if (img[start] || seen[start]) continue;
    let touchesBorder = false;
    let top = h, bottom = 0;
    region.length = 0;
    stack.push(start);
    seen[start] = 1;
    while (stack.length) {
      const p = stack.pop();
      region.push(p);
      const x = p % w, y = (p - x) / w;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) touchesBorder = true;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
      if (x > 0 && !seen[p - 1] && !img[p - 1]) { seen[p - 1] = 1; stack.push(p - 1); }
      if (x < w - 1 && !seen[p + 1] && !img[p + 1]) { seen[p + 1] = 1; stack.push(p + 1); }
      if (y > 0 && !seen[p - w] && !img[p - w]) { seen[p - w] = 1; stack.push(p - w); }
      if (y < h - 1 && !seen[p + w] && !img[p + w]) { seen[p + w] = 1; stack.push(p + w); }
    }
    if (!touchesBorder && region.length <= maxArea && bottom - top + 1 <= maxHeight) {
      for (const p of region) { img[p] = 1; filledMask[p] = 1; }
    }
  }
  return filledMask;
}

/**
 * Distance of every pixel to the nearest pixel where `isTarget` is true.
 * ("Chamfer" distance: steps cost 3 straight and 4 diagonal, so divide by 3 for pixels.)
 */
function distanceTo(isTarget, w, h) {
  const INF = 1e9;
  const d = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) d[i] = isTarget(i) ? 0 : INF;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (d[i] === 0) continue;
      let v = d[i];
      if (x > 0) v = Math.min(v, d[i - 1] + 3);
      if (y > 0) {
        v = Math.min(v, d[i - w] + 3);
        if (x > 0) v = Math.min(v, d[i - w - 1] + 4);
        if (x < w - 1) v = Math.min(v, d[i - w + 1] + 4);
      }
      d[i] = v;
    }
  for (let y = h - 1; y >= 0; y--)
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      if (d[i] === 0) continue;
      let v = d[i];
      if (x < w - 1) v = Math.min(v, d[i + 1] + 3);
      if (y < h - 1) {
        v = Math.min(v, d[i + w] + 3);
        if (x < w - 1) v = Math.min(v, d[i + w + 1] + 4);
        if (x > 0) v = Math.min(v, d[i + w - 1] + 4);
      }
      d[i] = v;
    }
  return d;
}

/**
 * Morphological "opening" with a round brush of the given radius:
 * keep only the parts of the ink where a whole circle of that size fits.
 */
function openRound(img, w, h, radius) {
  const r3 = radius * 3; // in chamfer units
  const toPaper = distanceTo((i) => !img[i], w, h);
  const centers = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) centers[i] = toPaper[i] >= r3 ? 1 : 0;
  const toCenter = distanceTo((i) => centers[i] === 1, w, h);
  const out = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) out[i] = img[i] && toCenter[i] <= r3 ? 1 : 0;
  return out;
}

/** The widest row of ink inside blob b between rows y0 and y1. */
function widestRow(img, w, b, y0, y1) {
  let best = 0;
  for (let y = Math.max(b.y0, Math.round(y0)); y <= Math.min(b.y1, Math.round(y1)); y++) {
    let n = 0;
    for (let x = b.x0; x <= b.x1; x++) n += img[y * w + x];
    best = Math.max(best, n);
  }
  return best;
}

/** Connected groups of ink pixels, with their bounding box and size. */
function components(img, w, h) {
  const label = new Int32Array(w * h);
  const result = [];
  const stack = [];
  for (let start = 0; start < w * h; start++) {
    if (!img[start] || label[start]) continue;
    const c = { x0: w, y0: h, x1: 0, y1: 0, area: 0 };
    label[start] = result.length + 1;
    stack.push(start);
    while (stack.length) {
      const p = stack.pop();
      const x = p % w, y = (p - x) / w;
      c.area++;
      if (x < c.x0) c.x0 = x;
      if (x > c.x1) c.x1 = x;
      if (y < c.y0) c.y0 = y;
      if (y > c.y1) c.y1 = y;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const q = ny * w + nx;
          if (img[q] && !label[q]) { label[q] = result.length + 1; stack.push(q); }
        }
      }
    }
    result.push(c);
  }
  return result;
}

// ---------------------------------------------------------------------------
// Clef, ledger lines, stems, flags
// ---------------------------------------------------------------------------

/** The clef is the first tall, wide symbol at the start of the staff. */
function findClef(shapes, staff) {
  const s = staff.spacing;
  const candidates = shapes.filter((c) => {
    const cw = c.x1 - c.x0 + 1, ch = c.y1 - c.y0 + 1;
    const cy = (c.y0 + c.y1) / 2;
    return ch >= 2.4 * s && cw >= 1.2 * s && cw <= 4 * s &&
      cy > staff.top - s && cy < staff.bottom + s &&
      c.x0 >= staff.x0 - s && c.x0 < staff.x0 + 6 * s;
  });
  candidates.sort((a, b) => a.x0 - b.x0);
  return candidates[0];
}

/** Notes far above or below the staff need all their short ledger lines; letters and text have none. */
function hasNeededLedgerLines(page, staff, step, cx, headWidth) {
  const s = staff.spacing;
  // C4 (step -2) needs 1 line below the staff, A3 (step -4) needs 2, and so on.
  const ledgers = [];
  for (let k = 1; k <= Math.floor(-step / 2); k++) ledgers.push(staff.bottom + k * s);
  for (let k = 1; k <= Math.floor((step - 8) / 2); k++) ledgers.push(staff.top - k * s);
  return ledgers.every((y) => hasLedgerAt(page, staff, y, cx, headWidth));
}

function hasLedgerAt({ img, w, h }, staff, ledgerY, cx, headWidth) {
  const s = staff.spacing;
  const need = Math.max(headWidth, s) + 0.25 * s;
  const reach = Math.round(need / 2 + s);
  for (let y = Math.round(ledgerY - staff.thickness - 1); y <= Math.round(ledgerY + staff.thickness + 1); y++) {
    if (y < 0 || y >= h) continue;
    let run = 0, best = 0;
    for (let x = Math.round(cx - reach); x <= Math.round(cx + reach); x++) {
      run = x >= 0 && x < w && img[y * w + x] ? run + 1 : 0;
      best = Math.max(best, run);
    }
    if (best >= need) return true;
  }
  return false;
}

/**
 * Hollow heads (half and whole notes) had a hole in their middle that step 3 filled.
 * A ledger line through the head splits the hole in two, above and below the
 * line, so a taller window is checked when the middle has no hole.
 */
function isHollow({ holes, w, h }, head, s) {
  const share = (dy, dx) => {
    let n = 0, total = 0;
    for (let y = Math.round(head.cy - dy * s); y <= Math.round(head.cy + dy * s); y++)
      for (let x = Math.round(head.cx - dx * s); x <= Math.round(head.cx + dx * s); x++) {
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        n += holes[y * w + x];
        total++;
      }
    return n / total;
  };
  return share(0.15, 0.25) > 0.2 || share(0.35, 0.35) > 0.1;
}

/**
 * A stem is a long vertical line touching the left or right side of the head.
 * Returns { x, top, bottom, side, up, bothSides } or null.
 * bothSides is true when long lines cross the middle on both sides (sharps and naturals).
 */
function findStem({ img, opened, w, h }, head, s) {
  let best = null;
  const sides = new Set();
  const yFrom = Math.max(0, Math.round(head.cy - 4.5 * s));
  const yTo = Math.min(h - 1, Math.round(head.cy + 4.5 * s));
  const inside = Math.round(0.3 * s);
  for (const [side, from, to] of [["right", head.x1 - inside, head.x1 + 2], ["left", head.x0 - 2, head.x0 + inside]]) {
    for (let x = Math.max(0, from); x <= Math.min(w - 1, to); x++) {
      // Vertical runs of ink in this column; keep the longest that touches the head.
      let start = -1;
      for (let y = yFrom; y <= yTo + 1; y++) {
        const on = y <= yTo && img[y * w + x];
        if (on && start < 0) start = y;
        if (!on && start >= 0) {
          const top = start, bottom = y - 1, length = bottom - top + 1;
          const touchesHead = top <= head.cy + 0.6 * s && bottom >= head.cy - 0.6 * s;
          if (touchesHead && length >= 2.2 * s) {
            // The strokes of a sharp or natural reach above AND below the middle,
            // and are thin: most of them vanished in step 5 (stacked chord heads did not).
            let fat = 0;
            for (let y = top; y <= bottom; y++) fat += opened[y * w + x];
            if (top < head.cy - 0.6 * s && bottom > head.cy + 0.6 * s && fat < 0.6 * length) sides.add(side);
            if (!best || length > best.length) best = { x, top, bottom, length, side, up: head.cy - top > bottom - head.cy };
          }
          start = -1;
        }
      }
    }
  }
  if (best) best.bothSides = sides.size === 2;
  return best;
}

/**
 * A dotted note has a small round dot just right of its head, in a space
 * (a head on a line gets its dot in the space above). The dot is a solid blob
 * about half a space wide: stems, ledger lines, flags, accidentals and the next
 * note's head are all longer or bigger.
 */
function hasDot(page, head, s) {
  // The picture before the staff lines were erased: a dot on a line stays whole.
  // Staff and ledger lines themselves are skipped because they are thin (see below).
  const { ink: img, w, h } = page;
  let x0 = head.x1 + 0.15 * s;
  if (head.stem && head.stem.side === "right") x0 = Math.max(x0, stemEdges(page, head.stem).right + 2);
  // After an up stem with a flag, the dot is pushed further right, past the flag.
  const x1 = head.x1 + (head.stem?.side === "right" ? 1.9 : 1.3) * s;
  const y0 = head.cy - 0.85 * s, y1 = head.cy + 0.45 * s;
  // Staff and ledger lines are thin: ink counts only where it is at least 0.3
  // spaces tall, so a dot drawn on a line is still found on its own.
  const tall = (p) => {
    let n = 1;
    for (let q = p - w; q >= 0 && img[q] && n < 0.3 * s; q -= w) n++;
    for (let q = p + w; q < w * h && img[q] && n < 0.3 * s; q += w) n++;
    return n >= 0.3 * s;
  };
  const ink = (p) => img[p] && tall(p);
  const seen = new Set();
  for (let y = Math.max(0, Math.round(y0)); y <= Math.min(h - 1, Math.round(y1)); y++) {
    for (let x = Math.max(0, Math.round(x0)); x <= Math.min(w - 1, Math.round(x1)); x++) {
      const start = y * w + x;
      if (!ink(start) || seen.has(start)) continue;
      // Measure this piece of ink, but give up as soon as it gets too big for a dot.
      const stack = [start];
      seen.add(start);
      let n = 0, left = x, right = x, top = y, bottom = y, tooBig = false;
      while (stack.length) {
        const p = stack.pop();
        const px = p % w, py = (p - px) / w;
        n++;
        left = Math.min(left, px); right = Math.max(right, px);
        top = Math.min(top, py); bottom = Math.max(bottom, py);
        if (right - left > 0.8 * s || bottom - top > 0.8 * s) { tooBig = true; break; }
        for (const q of [p - 1, p + 1, p - w, p + w]) {
          if (q >= 0 && q < w * h && !seen.has(q) && Math.abs((q % w) - px) <= 1 && ink(q)) { seen.add(q); stack.push(q); }
        }
      }
      if (tooBig) continue;
      // What is left is the middle of the dot (its round edges are short, so they
      // are skipped too): at least 0.2 spaces wide, 0.3 tall, and solid.
      const bw = right - left + 1, bh = bottom - top + 1;
      if (bw >= 0.2 * s && bh >= 0.3 * s && n >= 0.6 * bw * bh) return true;
    }
  }
  return false;
}

/** Is this "head" really the flag at the top of another note's up stem? */
function isFlagOf(head, heads, s) {
  if (!head.stem || head.stem.side !== "left" || head.stem.up) return false;
  return heads.some(
    (other) =>
      other !== head &&
      other.stem?.side === "right" &&
      other.stem.up &&
      Math.abs(other.stem.x - head.stem.x) <= 0.3 * s &&
      other.cy > head.cy + 1.5 * s
  );
}

/** Eighth notes have a flag or a beam at the far end of the stem. */
/** The stem is a few pixels wide: its left and right edge, where it is narrowest. */
function stemEdges({ img, w }, stem) {
  let best = { left: stem.x, right: stem.x, width: Infinity };
  for (let y = stem.top; y <= stem.bottom; y++) {
    let left = stem.x, right = stem.x;
    while (left > 0 && img[y * w + left - 1]) left--;
    while (right < w - 1 && img[y * w + right + 1]) right++;
    if (right - left < best.width) best = { left, right, width: right - left };
  }
  return best;
}

function hasFlagOrBeam(page, stem, s) {
  const { left, right } = stemEdges(page, stem);
  const tip = stem.up ? stem.top : stem.bottom;
  const y0 = stem.up ? tip : tip - 1.6 * s;
  const y1 = stem.up ? tip + 1.6 * s : tip;
  const inkRight = countInk(page, right + 2, y0, right + 1.1 * s, y1);
  const inkLeft = countInk(page, left - 1.1 * s, y0, left - 2, y1);
  return Math.max(inkRight, inkLeft) > 0.25 * s * s;
}

// ---------------------------------------------------------------------------
// Accidentals and key signatures
// ---------------------------------------------------------------------------

/**
 * Look at the ink in a box and decide if it is a sharp (#), flat (b) or natural (n).
 * Returns { type, y } where y is the height of the note it belongs to, or null.
 *
 *   sharp ♯: two strokes at the top (and at the bottom)
 *   natural ♮: one stroke at the top (left) and one at the bottom (right)
 *   flat ♭: one stroke at the top, and the bowl ends at the bottom left
 */
function classifyAccidental({ img, holes, w, h }, x0, y0, x1, y1, s) {
  x0 = Math.max(0, Math.round(x0)); x1 = Math.min(w - 1, Math.round(x1));
  y0 = Math.max(0, Math.round(y0)); y1 = Math.min(h - 1, Math.round(y1));
  let top = Infinity, bottom = -1, left = Infinity, right = -1, n = 0, holeN = 0;
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      if (!img[y * w + x]) continue;
      n++;
      top = Math.min(top, y); bottom = Math.max(bottom, y);
      left = Math.min(left, x); right = Math.max(right, x);
      holeN += holes[y * w + x];
    }
  const height = bottom - top + 1, width = right - left + 1;
  if (n < 0.3 * s * s || height < 1.6 * s || height > 3.6 * s || width < 0.4 * s || width > 1.5 * s) return null;
  if (holeN < 0.03 * s * s) return null; // all three signs enclose a small hole

  const band = Math.max(2, Math.round(0.15 * height));
  const topStrokes = strokesInRows(img, w, left, right, top, top + band);
  const bottomStrokes = strokesInRows(img, w, left, right, bottom - band, bottom);
  if (topStrokes.length >= 2) return { type: "#", y: (top + bottom) / 2 };
  if (topStrokes.length === 0 || bottomStrokes.length === 0) return null;
  const shift = bottomStrokes[0] - topStrokes[0];
  if (shift > 0.3 * s) return { type: "n", y: (top + bottom) / 2 };
  return { type: "b", y: bottom - 0.6 * s };
}

/** The middle x of each separate stroke of ink in a band of rows. */
function strokesInRows(img, w, left, right, y0, y1) {
  const strokes = [];
  let start = -1;
  for (let x = left; x <= right + 1; x++) {
    let on = false;
    for (let y = y0; y <= y1 && x <= right; y++) if (img[y * w + x]) { on = true; break; }
    if (on && start < 0) start = x;
    if (!on && start >= 0) { strokes.push((start + x - 1) / 2); start = -1; }
  }
  return strokes;
}

/** An accidental is the symbol directly left of a note head, at the same height. */
function findAccidental(page, head, s, startX) {
  // Stop before a stem on the left side of the head (stem-down notes),
  // and do not look back into the clef.
  const end = head.stem?.side === "left" ? stemEdges(page, head.stem).left - 3 : head.x0 - 2;
  const found = classifyAccidental(page, Math.max(startX, end - 1.6 * s), head.cy - 2 * s, end, head.cy + 2 * s, s);
  if (!found || Math.abs(found.y - head.cy) > 0.6 * s) return null;
  return found.type;
}

const SHARP_ORDER = ["F", "C", "G", "D", "A", "E", "B"];
const FLAT_ORDER = ["B", "E", "A", "D", "G", "C", "F"];

/**
 * Sharps or flats between the clef and the first note form the key signature.
 * We count their vertical strokes: a sharp has two, a flat one (with its
 * filled bowl low down on the right). This works even when they touch.
 */
function readKeySignature(page, staff, firstNoteX) {
  const { img, holes, w, h } = page;
  const s = staff.spacing;
  const x0 = Math.round(staff.startX + 1), x1 = Math.round(firstNoteX - 0.8 * s);
  const y0 = Math.max(0, Math.round(staff.top - 2 * s)), y1 = Math.min(h - 1, Math.round(staff.bottom + 2 * s));
  let sharpStrokes = 0, flats = 0, lastX = -Infinity;
  for (let x = x0; x <= x1; x++) {
    // The longest vertical run of ink in this column.
    let run = 0, best = 0, bestEnd = 0;
    for (let y = y0; y <= y1; y++) {
      run = img[y * w + x] ? run + 1 : 0;
      if (run > best) { best = run; bestEnd = y; }
    }
    if (best < 1.4 * s || best > 3.6 * s || x - lastX < 0.3 * s) continue;
    lastX = x;
    const top = bestEnd - best + 1;
    // A filled bowl to the right, in the lower part of the stroke, means a flat.
    let holeY = 0, holeN = 0;
    for (let y = top; y <= bestEnd; y++)
      for (let xx = x + 1; xx <= Math.min(w - 1, x + 0.7 * s); xx++)
        if (holes[y * w + xx]) { holeY += y; holeN++; }
    if (holeN > 0.03 * s * s && (holeY / holeN - top) / best > 0.6) flats++;
    else sharpStrokes++;
  }
  const sharps = Math.round(sharpStrokes / 2);
  const key = {};
  if (sharps > flats) for (const letter of SHARP_ORDER.slice(0, Math.min(7, sharps))) key[letter] = "#";
  else if (flats > 0) for (const letter of FLAT_ORDER.slice(0, Math.min(7, flats))) key[letter] = "b";
  return key;
}
