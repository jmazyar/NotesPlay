// png.mjs — a tiny PNG reader for the Node tests (8-bit, non-interlaced PNGs).
// In the browser, the canvas does this for us; Node has no canvas.
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";

export function readPng(path) {
  const buf = readFileSync(path);
  let pos = 8, width, height, depth, type, interlace, palette, trns;
  const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const name = buf.toString("ascii", pos + 4, pos + 8);
    const chunk = buf.subarray(pos + 8, pos + 8 + len);
    if (name === "IHDR") {
      width = chunk.readUInt32BE(0); height = chunk.readUInt32BE(4);
      depth = chunk[8]; type = chunk[9]; interlace = chunk[12];
    } else if (name === "PLTE") palette = chunk;
    else if (name === "tRNS") trns = chunk;
    else if (name === "IDAT") idat.push(chunk);
    pos += 12 + len;
  }
  if (depth !== 8 || interlace) throw new Error(`Unsupported PNG (depth ${depth}, interlace ${interlace})`);
  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type];
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? pixels[y * stride + x - channels] : 0;
      const b = y > 0 ? pixels[(y - 1) * stride + x] : 0;
      const c = x >= channels && y > 0 ? pixels[(y - 1) * stride + x - channels] : 0;
      let v = line[x];
      if (filter === 1) v += a;
      else if (filter === 2) v += b;
      else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      pixels[y * stride + x] = v & 255;
    }
  }
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const p = pixels.subarray(i * channels, (i + 1) * channels);
    let rgba;
    if (type === 0) rgba = [p[0], p[0], p[0], 255];
    else if (type === 2) rgba = [p[0], p[1], p[2], 255];
    else if (type === 3) rgba = [palette[p[0] * 3], palette[p[0] * 3 + 1], palette[p[0] * 3 + 2], trns && p[0] < trns.length ? trns[p[0]] : 255];
    else if (type === 4) rgba = [p[0], p[0], p[0], p[1]];
    else rgba = [p[0], p[1], p[2], p[3]];
    data.set(rgba, i * 4);
  }
  return { width, height, data };
}
