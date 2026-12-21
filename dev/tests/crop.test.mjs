// Browser tests for cropping and turning a picture before it is read (web/js/crop.js).
// Run with:  cd dev && node --test tests/crop.test.mjs
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { startServer } from "../serve.mjs";

const PORT = 8771;
const URL = `http://127.0.0.1:${PORT}/`;
const SAMPLE = new globalThis.URL("../../web/samples/sample.png", import.meta.url).pathname;
let server, browser, page, errors;

before(async () => {
  server = await startServer(PORT);
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  server?.close();
});

async function openApp(viewport = { width: 1200, height: 900 }) {
  page = await browser.newPage({ viewport });
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem("notesplay-welcomed", "1")); // no welcome screen
  await page.goto(URL);
  await page.waitForFunction(() => window.nsp);
  await page.click('[data-tab="image"]');
  return page;
}

const noteCount = () => page.evaluate(() => nsp.state.song.parts.reduce((n, p) => n + p.events.filter((e) => e.notes.length).length, 0));
const shownSize = () => page.evaluate(() => {
  const c = document.querySelector("#crop canvas");
  return [c.width, c.height];
});

test("a chosen picture is shown for cropping first, then read", async () => {
  await openApp();
  await page.setInputFiles("#file", SAMPLE);
  await page.waitForSelector("#crop .crop-box");
  assert.equal(await page.locator("#crop").isVisible(), true);
  assert.equal(await page.locator("#image-canvas").isVisible(), false); // not read yet
  assert.equal(await page.textContent("#image-status"), "");

  // Turning: the picture's sides swap, and four turns bring it back.
  const [w, h] = await shownSize();
  await page.click("#crop-right");
  assert.deepEqual(await shownSize(), [h, w]);
  await page.click("#crop-right");
  assert.deepEqual(await shownSize(), [w, h]);
  await page.click("#crop-left");
  await page.click("#crop-left");
  assert.deepEqual(await shownSize(), [w, h]);

  await page.click("#crop-read");
  await page.waitForFunction(() => /Found/.test(document.querySelector("#image-status").textContent));
  assert.equal(await page.textContent("#image-status"), "Found 28 notes on 4 staff lines.");
  assert.equal(await page.locator("#crop").isVisible(), false);
  assert.equal(await page.locator("#image-canvas").isVisible(), true);
  assert.equal(await noteCount(), 28);
  assert.deepEqual(errors, []);
  await page.close();
});

test("dragging a corner makes the frame smaller, and only that part is read", async () => {
  await openApp();
  await page.setInputFiles("#file", SAMPLE);
  await page.waitForSelector("#crop .crop-box");
  await page.locator('[data-edge="se"]').scrollIntoViewIfNeeded();
  const stage = await page.locator(".crop-stage").boundingBox();
  // Drag the bottom-right corner up to half the height: only the top staff lines stay.
  const corner = await page.locator('[data-edge="se"]').boundingBox();
  await page.mouse.move(corner.x + corner.width / 2, corner.y + corner.height / 2);
  await page.mouse.down();
  await page.mouse.move(corner.x + corner.width / 2, corner.y + corner.height / 2 - stage.height / 2, { steps: 5 });
  await page.mouse.up();
  const box = await page.locator(".crop-box").boundingBox();
  assert.ok(Math.abs(box.height - stage.height / 2) < 4, `frame height ${box.height}`);

  await page.click("#crop-read");
  await page.waitForFunction(() => /Found|No|not/.test(document.querySelector("#image-status").textContent));
  const count = await noteCount();
  assert.ok(count > 0 && count < 28, `read ${count} notes`);
  assert.deepEqual(errors, []);
  await page.close();
});

test("Read all reads the whole picture", async () => {
  await openApp();
  await page.setInputFiles("#file", SAMPLE);
  await page.click("#crop-all");
  await page.waitForFunction(() => /Found/.test(document.querySelector("#image-status").textContent));
  assert.equal(await noteCount(), 28);
  await page.close();
});

test("the sample pictures are still read at once, and close the crop view", async () => {
  await openApp();
  await page.setInputFiles("#file", SAMPLE);
  await page.waitForSelector("#crop .crop-box");
  await page.click("#sample");
  await page.waitForFunction(() => /Found/.test(document.querySelector("#image-status").textContent));
  assert.equal(await page.locator("#crop").isVisible(), false);
  assert.equal(await noteCount(), 28);
  assert.deepEqual(errors, []);
  await page.close();
});

test("the crop view fits a phone, with its buttons and a hint", async () => {
  await openApp({ width: 390, height: 844 });
  await page.setInputFiles("#file", SAMPLE);
  await page.waitForSelector("#crop .crop-box");
  const stage = await page.locator(".crop-stage").boundingBox();
  assert.ok(stage.x >= 0 && stage.x + stage.width <= 390, `stage ${JSON.stringify(stage)}`);
  for (const id of ["#crop-left", "#crop-right", "#crop-all", "#crop-read"]) {
    const b = await page.locator(id).boundingBox();
    assert.ok(b.x >= 0 && b.x + b.width <= 390, `${id} fits`);
  }
  await page.click("#crop-right");
  assert.match(await page.textContent("#tip"), /Turns the picture/);
  await page.close();
});
