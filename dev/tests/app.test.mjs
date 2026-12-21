// Browser tests: open the app in Chromium and use it like a person would.
// Run with:  cd dev && npm install && npx playwright install chromium && npm test
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { startServer } from "../serve.mjs";

const PORT = 8766;
const URL = `http://127.0.0.1:${PORT}/`;
const scoreHelper = new globalThis.URL("./score.js", import.meta.url).pathname;
let server, browser, page, errors;

before(async () => {
  server = await startServer(PORT);
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  server?.close();
});

async function openApp() {
  page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(URL);
  await page.waitForFunction(() => window.nsp);
  return page;
}

const staffNotes = () => page.locator("#staff .vf-stavenote").count();
const events = () =>
  page.evaluate(() => nsp.state.events.map((c) => c.map((n) => n.letter + n.accidental + n.octave).join("+")).join(" "));

test("the app opens without errors", async () => {
  await openApp();
  assert.equal(await page.title(), "NoteScale Player");
  assert.equal(await page.locator("#staff svg").count(), 1);
  assert.equal(await page.locator(".key").count(), 37); // C3 … C6
  assert.deepEqual(errors, []);
  await page.close();
});

test("playing the piano writes notes on the staff", async () => {
  await openApp();
  for (const midi of [60, 62, 64, 66]) await page.click(`.key[data-midi="${midi}"]`);
  await page.keyboard.press("g"); // G4 on the computer keyboard
  await page.keyboard.press("k"); // C5
  assert.equal(await events(), "C4 D4 E4 F#4 G4 C5");
  assert.equal(await staffNotes(), 6);
  await page.click("#undo");
  assert.equal(await staffNotes(), 5);
  await page.click("#clear");
  assert.equal(await staffNotes(), 0);
  assert.deepEqual(errors, []);
  await page.close();
});

test("note length and octave controls", async () => {
  await openApp();
  await page.click('#duration [data-value="h"]');
  await page.keyboard.press("x"); // octave up: the home row now starts at C5
  await page.keyboard.press("a");
  const note = await page.evaluate(() => nsp.state.events[0][0]);
  assert.equal(`${note.letter}${note.octave}/${note.duration}`, "C5/h");
  assert.equal(await page.textContent("#octave"), "C5");
  await page.close();
});

test("scales: pattern, keyboard colours and staff", async () => {
  await openApp();
  await page.click('[data-tab="scales"]');
  await page.selectOption("#root", "D");
  await page.selectOption("#scale", "harmonicMinor");
  assert.equal(await page.textContent("#pattern"), "W–H–W–W–H–3H–H");
  assert.equal(await page.locator(".key.root").count(), 3); // D3, D4, D5
  await page.click("#scale-write");
  assert.equal(await events(), "D4 E4 F4 G4 A4 Bb4 C#5 D5");
  assert.match(await page.textContent("#scale-guess"), /D Harmonic Minor/);
  // Black keys are now spelled to fit the scale: A#/Bb is Bb.
  await page.click('[data-tab="keyboard"]');
  await page.click('.key[data-midi="70"]');
  assert.match(await events(), / Bb4$/);
  await page.close();
});

test("play highlights each note and finishes", async () => {
  await openApp();
  await page.click('[data-tab="scales"]');
  await page.fill("#tempo", "600");
  await page.click("#scale-write");
  await page.click("#play");
  await page.waitForFunction(() => nsp.state.highlight >= 3);
  await page.waitForFunction(() => nsp.state.highlight === -1, null, { timeout: 5000 });
  assert.deepEqual(errors, []);
  await page.close();
});

test("playing a scale stops the staff playback and its highlight", async () => {
  await openApp();
  await page.click('[data-tab="scales"]');
  await page.fill("#tempo", "60");
  await page.click("#scale-write");
  await page.click("#play");
  await page.waitForFunction(() => nsp.state.highlight >= 1);
  await page.click("#scale-play");
  assert.equal(await page.evaluate(() => nsp.state.highlight), -1);
  await page.close();
});

test("the sample image is read into notes", async () => {
  await openApp();
  await page.click('[data-tab="image"]');
  await page.click("#sample");
  await page.waitForFunction(() => /Found/.test(document.querySelector("#image-status").textContent));
  assert.equal(await page.textContent("#image-status"), "Found 28 notes on 4 staff lines.");
  assert.match(await events(), /^E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4 D4/);
  assert.equal(await page.locator("#image-canvas").isVisible(), true);
  await page.close();
});

test("an image can be chosen as a file", async () => {
  await openApp();
  await page.click('[data-tab="image"]');
  await page.setInputFiles("#file", new globalThis.URL("../../web/samples/sample.png", import.meta.url).pathname);
  await page.waitForFunction(() => /Found/.test(document.querySelector("#image-status").textContent));
  assert.equal(await staffNotes(), 28);
  await page.close();
});

test("the app works offline after the first visit", async () => {
  const context = await browser.newContext();
  const p = await context.newPage();
  await p.goto(URL);
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.reload(); // let the service worker see every file once
  await p.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await p.reload();
  assert.equal(await p.title(), "NoteScale Player");
  await p.waitForFunction(() => window.nsp);
  await context.close();
});

// Recognition: draw scores with VexFlow and read them back.
const scores = [
  { name: "G major with sharp", notes: "G4 A4 B4 C5 D5 E5 F#5 G5", want: "G4/q A4/q B4/q C5/q D5/q E5/q F#5/q G5/q" },
  { name: "flats", notes: "Eb4 F4 Gb4 Ab4 Bb4 Cb5 Db5 Eb5", want: "Eb4/q F4/q Gb4/q Ab4/q Bb4/q Cb5/q Db5/q Eb5/q" },
  { name: "key of D", key: "D", notes: "D4 E4 F4 G4 A4 B4 C5 D5", want: "D4/q E4/q F#4/q G4/q A4/q B4/q C#5/q D5/q" },
  { name: "key of Eb", key: "Eb", notes: "E4/h F4 G4 A4 B4/q C5 D5 E5", want: "Eb4/h F4/h G4/h Ab4/h Bb4/q C5/q D5/q Eb5/q" },
  { name: "naturals", key: "G", notes: "F4 Fn4 G4 F#4 C#5 Cn5 Bb4 Bn4", want: "F#4/q F4/q G4/q F#4/q C#5/q C5/q Bb4/q B4/q" },
  { name: "lengths and ledger lines", notes: "A3/w B3/h C4/q D4 C6/h A5/q G5/8 E5 F#4/h", want: "A3/w B3/h C4/q D4/q C6/h A5/q G5/8 E5/8 F#4/h" },
  { name: "beamed eighths", beam: true, notes: "C4/8 D4 E4 F4 G4 A4 B4 C5 E5/q D5", want: "C4/8 D4/8 E4/8 F4/8 G4/8 A4/8 B4/8 C5/8 E5/q D5/q" },
  { name: "chords", notes: "C4+E4+G4/h F4+A4+C5 G4+B4+D5/q C4+G4+C5/w", want: "C4+E4+G4/h F4+A4+C5/h G4+B4+D5/q C4+G4+C5/w" },
  { name: "bass clef", clef: "bass", key: "Bb", notes: "B2 C3 D3 E3 F3 G3 A3 B3 D4", want: "Bb2/q C3/q D3/q Eb3/q F3/q G3/q A3/q Bb3/q D4/q" },
  { name: "two staves", rows: ["C4 D4 E4 F4", "G4 A4 B4 C5"], want: "C4/q D4/q E4/q F4/q G4/q A4/q B4/q C5/q" },
  { name: "small picture", scale: 0.7, notes: "C4 E4 G4 C5 A4/h F4", want: "C4/q E4/q G4/q C5/q A4/h F4/h" },
  { name: "large picture", scale: 2.2, notes: "C4 E4 G4 C5 A4/h F#4", want: "C4/q E4/q G4/q C5/q A4/h F#4/h" },
  { name: "photo", photo: { angle: 0 }, scale: 1.6, key: "D", beam: true, notes: "D4 E4 F4 G4 A4/h B4/8 C5 D5/q", want: "D4/q E4/q F#4/q G4/q A4/h B4/8 C#5/8 D5/q" },
  { name: "tilted photo", photo: { angle: 1.5 }, scale: 1.6, notes: "C4 E4 G4 C5 A4/h F4 D5", want: "C4/q E4/q G4/q C5/q A4/h F4/h D5/h" },
  { name: "tilted the other way", photo: { angle: -3, blur: 1.2 }, scale: 1.6, notes: "G4 B4 D5 G5/h E5/8 C5 A4/q", want: "G4/q B4/q D5/q G5/h E5/8 C5/8 A4/q" },
];

test("reading notes from pictures", async (t) => {
  await openApp();
  await page.addScriptTag({ path: scoreHelper });
  for (const score of scores) {
    await t.test(score.name, async () => {
      const result = await page.evaluate((s) => window.renderAndRead(s), score);
      assert.equal(result.notes, score.want);
    });
  }
  await page.close();
});
