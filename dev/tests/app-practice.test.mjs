// Browser tests of the app: 🎯 practice: Wait for me and Play along.
// Run with:  cd dev && npm install && npx playwright install chromium && npm test
// (one file of several app-*.test.mjs, which run at the same time; shared helpers in app-helpers.mjs)
import { test } from "node:test";
import assert from "node:assert/strict";
import { useBrowser, page, errors, openApp, more, events } from "./app-helpers.mjs";

useBrowser();

test("undo during practice ends the practice", async () => {
  await openApp();
  for (const midi of [60, 62]) await page.click(`.key[data-midi="${midi}"]`);
  await page.click("#practice");
  await page.click("#practice-wait");
  await page.click("#undo");
  assert.equal(await page.getAttribute("#practice", "aria-pressed"), "false");
  assert.equal(await page.isVisible("#practice-hint"), false);
  await page.click('.key[data-midi="64"]'); // plays and writes again
  assert.equal(await events(), "C4 E4");
  await page.close();
});

test("practice mode waits for the right key", async () => {
  await openApp();
  for (const midi of [60, 62, 64]) await page.click(`.key[data-midi="${midi}"]`);
  await page.click("#practice");
  assert.equal(await page.isVisible("#hand-choice"), false); // one staff: no hands to choose
  await page.click("#practice-wait");
  assert.match(await page.textContent("#practice-hint"), /Play C4 .*note 1 of 3/);
  assert.equal(await page.locator('.key.hint[data-midi="60"]').count(), 1);
  assert.equal(await page.locator("#staff .vf-stavenote.playing").count(), 1);
  await page.click('.key[data-midi="64"]'); // wrong
  assert.match(await page.textContent("#practice-hint"), /note 1 of 3/);
  for (const midi of [60, 62, 64]) await page.click(`.key[data-midi="${midi}"]`);
  assert.match(await page.textContent("#practice-hint"), /Well done/);
  assert.equal(await page.getAttribute("#practice", "aria-pressed"), "false");
  assert.equal(await events(), "C4 D4 E4"); // practising writes nothing
  assert.equal(await page.locator(".key.hint").count(), 0);
  assert.deepEqual(errors, []);
  await page.close();
});

test("practice one hand, or play along for a score", async () => {
  await openApp();
  await page.evaluate(() => {
    const n = (letter, octave) => ({ letter, accidental: "", octave });
    nsp.setSong({ parts: [
      { clef: "treble", events: [{ notes: [n("E", 4)], duration: "q" }, { notes: [n("F", 4)], duration: "q" }, { notes: [n("G", 4)], duration: "q" }] },
      { clef: "bass", events: [{ notes: [n("C", 3)], duration: "h." }] },
    ] }, "twinkle");
  });
  // The left hand, note by note
  await page.click("#practice");
  await page.click('#hand-choice [data-hand="left"]');
  await page.click("#practice-wait");
  assert.match(await page.textContent("#practice-hint"), /Play C3 .*note 1 of 1/);
  await page.click('.key[data-midi="48"]');
  assert.match(await page.textContent("#practice-hint"), /Well done/);
  // Play along with the right hand: two of three notes on time
  await more();
  await page.fill("#tempo", "120");
  await page.click("#practice");
  await page.click('#hand-choice [data-hand="right"]');
  await page.click("#practice-along");
  for (const [step, midi] of [[0, 64], [1, 65]]) {
    await page.waitForFunction((s) => nsp.state.highlight === s, step, { timeout: 5000 });
    await page.click(`.key[data-midi="${midi}"]`);
  }
  await page.waitForFunction(() => /%/.test(document.querySelector("#practice-hint").textContent), null, { timeout: 5000 });
  assert.match(await page.textContent("#practice-hint"), /67%: 2 of 3 notes on time\. A new best!/);
  assert.equal(await page.getAttribute("#practice", "aria-pressed"), "false");
  assert.equal(await events(), "E4 F4 G4"); // nothing written
  await page.click('[data-tab="songs"]');
  assert.equal((await page.textContent('[data-song="twinkle"] .score')).trim(), "★ 67%");
  assert.deepEqual(errors, []);
  await page.close();
});

test("changing the speed while playing along keeps playing along", async () => {
  await openApp();
  for (const midi of [60, 62, 64, 65]) await page.click(`.key[data-midi="${midi}"]`);
  await page.click("#practice");
  await page.click("#practice-along");
  await more();
  await page.click('#speed [data-speed="0.5"]');
  assert.equal(await page.evaluate(() => nsp.state.speed), 0.5);
  assert.equal(await page.getAttribute("#practice", "aria-pressed"), "true");
  assert.match(await page.textContent("#practice-hint"), /with the music/);
  await page.click("#stop");
  assert.equal(await page.getAttribute("#practice", "aria-pressed"), "false");
  assert.deepEqual(errors, []);
  await page.close();
});
