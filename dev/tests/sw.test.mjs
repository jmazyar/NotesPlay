// Tests for web/sw.js — the files kept for offline use. Run with:  cd dev && npm test
// A file the app needs but sw.js does not list is silently missing offline.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";

const web = new URL("../../web/", import.meta.url);
const source = readFileSync(new URL("sw.js", web), "utf8");

/** The paths in sw.js's FILES list (the piano recordings are made by code, so they are added here). */
function listed() {
  const block = /const FILES = \[([\s\S]*?)\n\];/.exec(source)?.[1];
  assert.ok(block, "sw.js has a FILES list");
  const notes = /\.\.\.\[([\s\S]*?)\]\.map/.exec(block)?.[1] ?? "";
  const files = [...block.replace(notes, "").matchAll(/^\s*"([^"]+)",/gm)].map((m) => m[1]);
  for (const [, n] of notes.matchAll(/"([^"]+)"/g)) files.push(`sounds/piano/${n}.mp3`);
  return new Set(files);
}

const filesIn = (dir, ext) => readdirSync(new URL(dir, web)).filter((f) => ext.test(f)).map((f) => `${dir}${f}`);

test("every file sw.js lists exists", () => {
  for (const file of listed()) {
    if (file === "./") continue;
    assert.ok(existsSync(new URL(file, web)), `sw.js lists ${file}, which is not in web/`);
  }
});

test("every file the app loads is kept for offline use", () => {
  const files = listed();
  const needed = [
    "index.html",
    "manifest.webmanifest",
    ...filesIn("js/", /\.js$/),
    ...filesIn("css/", /\.css$/),
    ...filesIn("vendor/", /\.js$/),
    ...filesIn("icons/", /\.(svg|png)$/),
    ...filesIn("samples/", /\.(png|jpe?g)$/),
    ...filesIn("sounds/piano/", /\.mp3$/),
  ];
  const missing = needed.filter((f) => !files.has(f));
  assert.deepEqual(missing, [], `add these to FILES in web/sw.js: ${missing.join(", ")}`);
});
