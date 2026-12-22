// app-helpers.mjs — what the browser tests of the app share (the app-*.test.mjs files).
// Each test file calls useBrowser() once: it gets its own web server, on a free port,
// and its own Chromium, so the files can run at the same time (npm test runs them in parallel).
import { before, after } from "node:test";
import { chromium } from "playwright";
import { startServer } from "../serve.mjs";

// The page of the running test, and the errors it threw. (Live bindings: the importing
// files always see the current page.)
export let page, errors, browser, URL;
let server;

/** Start a server and a browser before this file's tests, and stop them after. `launch`: Chromium's options. */
export function useBrowser(launch = {}) {
  before(async () => {
    server = await startServer(0); // 0: any free port, so files running together never clash
    URL = `http://127.0.0.1:${server.address().port}/`;
    browser = await chromium.launch(launch);
  });
  after(async () => {
    await browser?.close();
    server?.close();
  });
}

/** A new page (not opened yet), which collects its errors. Default: a 1200 × 900 window. */
export async function newPage(options = { viewport: { width: 1200, height: 900 } }) {
  page = await browser.newPage(options);
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return page;
}

/** The app in a new page, without the welcome screen of the first visit. */
export async function openApp() {
  await newPage();
  await page.addInitScript(() => localStorage.setItem("playnotes-welcomed", "1")); // no welcome screen
  await page.goto(URL);
  await page.waitForFunction(() => window.nsp);
  return page;
}

/** Draws a score with VexFlow and reads it back (see score.js). */
export const scoreHelper = new globalThis.URL("./score.js", import.meta.url).pathname;

// Opens the "More" menu, where the less common options are.
export const more = () => page.evaluate(() => (document.querySelector("#more-menu").open = true));
export const staffNotes = () => page.locator("#staff .vf-stavenote").count();
// The notes of one part as text, e.g. "C4 D4+F4 R" (R is a rest).
export const events = (part = 0) =>
  page.evaluate(
    (p) =>
      nsp.state.song.parts[p].events
        .map((e) => (e.notes.length ? e.notes.map((n) => n.letter + n.accidental + n.octave).join("+") : "R"))
        .join(" "),
    part
  );

/** Count what the metronome and the instrument play (start a page with this before playing). */
export async function listenToSounds() {
  await page.click("#settings-toggle");
  await page.selectOption("#sound", "synth");
  await page.evaluate(() => {
    window.heard = [];
    const synth = Tone.Synth.prototype.triggerAttackRelease;
    Tone.Synth.prototype.triggerAttackRelease = function (frequency, ...rest) {
      if (frequency === 1760 || frequency === 1175) heard.push(frequency === 1760 ? "TICK" : "tick");
      return synth.call(this, frequency, ...rest);
    };
    const poly = Tone.PolySynth.prototype.triggerAttackRelease;
    Tone.PolySynth.prototype.triggerAttackRelease = function (...args) {
      heard.push("note");
      return poly.apply(this, args);
    };
  });
}
