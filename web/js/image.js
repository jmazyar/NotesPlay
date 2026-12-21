// image.js — the picture-processing steps used by the note recognizer (omr.js).
// Nothing here knows about music: these work on any black-and-white picture.
//
// A picture is a flat array of pixels, row after row: pixel (x, y) is at y * w + x.
// "gray" pictures hold brightness (0 black … 255 white), "ink" pictures 1 (ink) or 0 (paper).

// ---------------------------------------------------------------------------
// Image basics
// ---------------------------------------------------------------------------

export function toGray({ width, height, data }) {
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
export function findTilt(ink, w, h) {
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
export function rotate(gray, w, h, degrees) {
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
export function resize(gray, w, h, factor) {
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
export function binarize(gray, w, h) {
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

export function integral(values, w, h) {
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

export function boxMean(sum, w, h, x, y, r) {
  const x0 = Math.max(0, x - r), y0 = Math.max(0, y - r);
  const x1 = Math.min(w - 1, x + r), y1 = Math.min(h - 1, y + r);
  const W = w + 1;
  const total = sum[(y1 + 1) * W + x1 + 1] - sum[y0 * W + x1 + 1] - sum[(y1 + 1) * W + x0] + sum[y0 * W + x0];
  return total / ((x1 - x0 + 1) * (y1 - y0 + 1));
}

export function median(values) {
  const v = [...values].sort((a, b) => a - b);
  return v[Math.floor(v.length / 2)];
}

/** Number of ink pixels in a box. */
export function countInk({ img, w, h }, x0, y0, x1, y1) {
  let n = 0;
  for (let y = Math.max(0, Math.round(y0)); y <= Math.min(h - 1, Math.round(y1)); y++)
    for (let x = Math.max(0, Math.round(x0)); x <= Math.min(w - 1, Math.round(x1)); x++) n += img[y * w + x];
  return n;
}

// ---------------------------------------------------------------------------
// Shapes
// ---------------------------------------------------------------------------

/** Turn small enclosed white areas into ink. Returns a mask of what was filled. */
export function fillSmallHoles(img, w, h, maxArea, maxHeight) {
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
export function distanceTo(isTarget, w, h) {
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
export function openRound(img, w, h, radius) {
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
export function widestRow(img, w, b, y0, y1) {
  let best = 0;
  for (let y = Math.max(b.y0, Math.round(y0)); y <= Math.min(b.y1, Math.round(y1)); y++) {
    let n = 0;
    for (let x = b.x0; x <= b.x1; x++) n += img[y * w + x];
    best = Math.max(best, n);
  }
  return best;
}

/** Connected groups of ink pixels, with their bounding box and size. */
export function components(img, w, h) {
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
