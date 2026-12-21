// Browser test: the ⤢ full screen piano, with big keys for phones.
// Run with:  cd dev && node --test tests/piano-fullscreen.test.mjs
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { startServer } from "../serve.mjs";

const PORT = 8772;
const URL = `http://127.0.0.1:${PORT}/`;
let server, browser;

before(async () => {
  server = await startServer(PORT);
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  server?.close();
});

async function openApp(options = {}) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, ...options });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem("notesplay-welcomed", "1")); // no welcome screen
  if (options.noFullscreen) await page.addInitScript(() => {
    // Like an iPhone: no full screen for elements.
    Element.prototype.requestFullscreen = undefined;
    Element.prototype.webkitRequestFullscreen = undefined;
  });
  await page.goto(URL);
  await page.waitForFunction(() => window.nsp);
  return { page, errors };
}

const isFull = (page) =>
  page.evaluate(() => {
    const card = document.querySelector(".piano-card");
    return document.fullscreenElement === card || card.classList.contains("full");
  });
const keyHeight = (page) => page.evaluate(() => document.querySelector('.key[data-midi="60"]').getBoundingClientRect().height);
const written = (page) => page.evaluate(() => nsp.state.song.parts[0].events.length);

async function checkFullScreen(page, errors, closeWith) {
  const before = await keyHeight(page);
  await page.click("#piano-full");
  await page.waitForFunction(() => document.querySelector(".piano-card").classList.contains("full"));
  assert.ok(await isFull(page));
  const tall = await keyHeight(page);
  assert.ok(tall > before * 2, `keys are taller: ${before} → ${tall}`);
  assert.match(await page.getAttribute("#piano-full", "aria-label"), /Close/);
  // A key still sounds and writes a note.
  const notes = await written(page);
  await page.click('.key[data-midi="60"]');
  assert.equal(await written(page), notes + 1);
  await closeWith();
  await page.waitForFunction(() => !document.querySelector(".piano-card").classList.contains("full") && !document.fullscreenElement);
  assert.equal(await isFull(page), false);
  assert.equal(await page.evaluate(() => document.fullscreenElement), null);
  assert.equal(Math.round(await keyHeight(page)), Math.round(before));
  assert.equal(await page.getAttribute("#piano-full", "aria-label"), "Full screen piano");
  assert.deepEqual(errors, []);
}

test("the full screen piano: big keys that still write notes, and back", async () => {
  const { page, errors } = await openApp();
  await checkFullScreen(page, errors, () => page.click("#piano-full"));
  await page.close();
});

test("without the browser's full screen (iPhone), the piano covers the page; Esc and Back close it", async () => {
  const { page, errors } = await openApp({ noFullscreen: true });
  await checkFullScreen(page, errors, () => page.keyboard.press("Escape"));
  await checkFullScreen(page, errors, () => page.goBack());
  assert.equal(new globalThis.URL(page.url()).pathname, "/"); // still in the app
  await checkFullScreen(page, errors, () => page.click("#piano-full"));
  await page.close();
});
