// Browser tests of the app: the rest of the page: the welcome, hints, My songs, tabs, links, offline use, settings.
// Run with:  cd dev && npm install && npx playwright install chromium && npm test
// (one file of several app-*.test.mjs, which run at the same time; shared helpers in app-helpers.mjs)
import { test } from "node:test";
import assert from "node:assert/strict";
import { useBrowser, page, errors, browser, URL, newPage, openApp, more, events } from "./app-helpers.mjs";

useBrowser();

test("the first visit offers three big choices", async () => {
  await newPage();
  await page.goto(URL);
  await page.waitForFunction(() => window.nsp);
  assert.equal(await page.isVisible("#welcome"), true);
  assert.equal(await page.isVisible("#staff"), false);
  await page.click('[data-welcome="songs"]');
  assert.equal(await page.isVisible("#welcome"), false);
  assert.equal(await page.isVisible('[data-panel="songs"]'), true);
  await page.reload();
  await page.waitForFunction(() => window.nsp);
  assert.equal(await page.isVisible("#welcome"), false); // only once
  assert.equal(await page.isVisible("#staff"), true);
  assert.deepEqual(errors, []);
  await page.close();
});

test("hints explain what an option means, in a bubble next to it", async () => {
  await openApp();
  // The bubble shows (hovering: after a moment) with this text, next to `selector`.
  const bubbleAt = async (selector, text) => {
    await page.waitForFunction((re) => new RegExp(re).test(document.querySelector("#tip:not([hidden])")?.textContent ?? ""), text.source);
    const [tip, at] = [await page.locator("#tip").boundingBox(), await page.locator(selector).boundingBox()];
    const near = tip.y + tip.height <= at.y + 1 || tip.y >= at.y + at.height - 1; // above or below it…
    assert.ok(near && Math.abs(tip.y - at.y) < 200, `the bubble is next to ${selector}`); // …and close
    assert.ok(tip.x >= 0 && tip.x + tip.width <= 1200, "the bubble stays in the window");
  };
  assert.equal(await page.isHidden("#tip"), true);
  await page.click('#duration [data-value="q"]');
  await bubbleAt('#duration [data-value="q"]', /Quarter note: 1 beat/);
  await page.hover("#dot");
  await bubbleAt("#dot", /one and a half times/);
  await page.hover("#loop");
  await bubbleAt("#loop", /Repeat/);
  await more();
  await page.hover("#metronome");
  await bubbleAt("#metronome", /click on every beat/);
  await page.keyboard.press("Escape");
  assert.equal(await page.isHidden("#tip"), true);
  assert.deepEqual(errors, []);
  await page.close();
});

test("My songs: save a piece by name, load it again, delete it", async () => {
  await openApp();
  for (const midi of [60, 64, 67]) await page.click(`.key[data-midi="${midi}"]`);
  page.once("dialog", (d) => d.accept("Little tune"));
  await more();
  await page.click("#save-song");
  await page.click("#clear"); // 🗑️ on the top bar
  assert.equal(await events(), "");
  await page.click('[data-tab="songs"]');
  assert.equal(await page.isVisible("#my-songs"), true);
  await page.click('.my-song:has-text("Little tune") .song-open');
  assert.equal(await events(), "C4 E4 G4");
  await page.reload();
  await page.waitForFunction(() => window.nsp);
  await page.click('[data-tab="songs"]');
  page.once("dialog", (d) => d.accept());
  await page.click(".my-song .song-delete");
  assert.equal(await page.isVisible("#my-songs"), false);
  assert.deepEqual(errors, []);
  await page.close();
});

test("My songs: a new piece gets a free name, and replacing another one is asked first", async () => {
  await openApp();
  const save = async (answers) => {
    const asked = [];
    const answer = (d) => {
      asked.push(d.message());
      const reply = answers.shift();
      if (reply === false) d.dismiss();
      else d.accept(reply ?? d.defaultValue());
      if (answers.length) page.once("dialog", answer);
    };
    page.once("dialog", answer);
    await more();
    await page.click("#save-song");
    return asked;
  };
  const titles = () => page.evaluate(() => [...document.querySelectorAll(".my-song strong")].map((s) => s.textContent));
  await page.click('.key[data-midi="60"]');
  await save([undefined]); // "My song 1"
  await page.click("#clear"); // 🗑️ on the top bar
  await page.click('.key[data-midi="62"]');
  await save([undefined]); // "My song 2"
  await page.click('[data-tab="songs"]');
  page.once("dialog", (d) => d.accept());
  await page.click('.my-song:has-text("My song 1") .song-delete');
  // A third piece: "My song 1" is free again; "My song 2" is not overwritten.
  await page.click("#clear"); // 🗑️ on the top bar
  await page.click('.key[data-midi="64"]');
  await save([undefined]);
  assert.deepEqual((await titles()).sort(), ["My song 1", "My song 2"]);
  // Saving under another piece's name asks; saying no keeps it.
  await page.click("#clear"); // 🗑️ on the top bar
  await page.click('.key[data-midi="65"]');
  const asked = await save(["My song 2", false]);
  assert.match(asked[1], /already in My songs/);
  await page.click('.my-song:has-text("My song 2") .song-open');
  assert.equal(await events(), "D4");
  // The More menu leads to My songs.
  await page.click('[data-tab="keyboard"]');
  await more();
  await page.click("#open-my-songs");
  assert.equal(await page.isVisible("#my-songs"), true);
  assert.deepEqual(errors, []);
  await page.close();
});

test("the tabs can be used with the arrow keys", async () => {
  await openApp();
  await page.focus('[data-tab="keyboard"]');
  await page.keyboard.press("ArrowRight");
  assert.equal(await page.getAttribute('[data-tab="songs"]', "aria-selected"), "true");
  assert.equal(await page.isVisible('[data-panel="songs"]'), true);
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft"); // round to the last tab
  assert.equal(await page.getAttribute('[data-tab="listen"]', "aria-selected"), "true");
  assert.equal(await page.evaluate(() => document.activeElement.dataset.tab), "listen");
  assert.equal(await page.getAttribute('[data-tab="listen"]', "aria-controls"), "panel-listen");
  assert.deepEqual(errors, []);
  await page.close();
});

test("a link carries the notes, and they can be saved as MIDI or a picture", async () => {
  await openApp();
  await page.click('[data-tab="songs"]');
  await page.click('[data-song="amazing-grace"]');
  await page.click("#stop");
  const link = await page.evaluate(async () => (await import("/js/share.js")).linkFor(nsp.state.song, 72));
  const original = await events();
  // Downloads
  for (const [button, name] of [["#export-midi", "notes.mid"], ["#export-png", "notes.png"]]) {
    await page.click("#more-menu summary");
    const [file] = await Promise.all([page.waitForEvent("download"), page.click(button)]);
    assert.equal(file.suggestedFilename(), name);
  }
  await page.close();
  // A new visitor opens the link.
  await newPage({});
  await page.goto(link);
  await page.waitForFunction(() => window.nsp);
  assert.equal(await events(), original);
  assert.equal(await page.inputValue("#tempo"), "72");
  assert.equal(await page.inputValue("#time"), "3/4");
  assert.equal(await page.evaluate(() => location.hash), ""); // a reload keeps the visitor's own changes
  assert.deepEqual(errors, []);
  await page.close();
});

test("the app works offline after the first visit", async () => {
  const context = await browser.newContext();
  const p = await context.newPage();
  await p.goto(URL);
  // The service worker is ready once it has saved every file in its list. A file that is
  // missing from web/ makes that fail, and "ready" would wait for ever: give up after a while.
  const ready = () =>
    p.evaluate(() =>
      Promise.race([
        navigator.serviceWorker.ready,
        new Promise((_, reject) => setTimeout(() => reject(new Error("The service worker did not install: is a file in sw.js missing from web/?")), 15000)),
      ])
    );
  await ready();
  await p.reload(); // let the service worker see every file once
  await ready();
  await context.setOffline(true);
  await p.reload();
  assert.equal(await p.title(), "Play Notes");
  await p.waitForFunction(() => window.nsp);
  await context.close();
});

test("sound and tuning are kept, and Reset settings brings them back", async () => {
  await openApp();
  assert.equal(await page.isVisible("#settings"), false);
  await page.click("#settings-toggle");
  await page.selectOption("#sound", "synth");
  await page.fill("#tuning", "432");
  await page.locator("#tuning").blur(); // leaving the field takes the new tuning
  await page.reload();
  await page.waitForFunction(() => window.nsp);
  assert.equal(await page.inputValue("#sound"), "synth");
  assert.equal(await page.inputValue("#tuning"), "432");
  // Reset: everything as at first (after a question), and the page loads again.
  await page.click("#settings-toggle");
  page.once("dialog", (d) => d.accept());
  await Promise.all([page.waitForEvent("load"), page.click("#reset-settings")]);
  await page.waitForFunction(() => window.nsp);
  assert.equal(await page.inputValue("#sound"), "piano");
  assert.equal(await page.inputValue("#tuning"), "440");
  assert.deepEqual(errors, []);
  await page.close();
});
