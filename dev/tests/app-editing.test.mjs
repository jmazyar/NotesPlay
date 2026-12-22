// Browser tests of the app: writing and changing notes: the piano, the staff, undo, the edit bar, keys and shortcuts.
// Run with:  cd dev && npm install && npx playwright install chromium && npm test
// (one file of several app-*.test.mjs, which run at the same time; shared helpers in app-helpers.mjs)
import { test } from "node:test";
import assert from "node:assert/strict";
import { useBrowser, page, errors, URL, newPage, openApp, more, staffNotes, events } from "./app-helpers.mjs";

useBrowser();

test("several notes: select, change, copy and paste; drag a note up", async () => {
  await openApp();
  for (const midi of [60, 62, 64, 65]) await page.click(`.key[data-midi="${midi}"]`);
  const targets = page.locator("#staff .note-target");
  await targets.nth(0).click();
  await targets.nth(2).click({ modifiers: ["Shift"] });
  assert.equal(await page.textContent("#edit-label"), "3 notes");
  await page.click('[data-edit="up"]');
  assert.equal(await events(), "D4 E4 F4 F4");
  await page.click('[data-edit="copy"]');
  await page.click('[data-edit="done"]');
  await page.click("#paste");
  assert.equal(await events(), "D4 E4 F4 F4 D4 E4 F4");
  await page.click("#undo");
  // "Select more" (for phones) and Delete
  await targets.nth(1).click();
  await page.click('[data-edit="more"]');
  await page.click('[data-edit="delete"]');
  assert.equal(await events(), "D4 F4");
  await page.click('[data-edit="done"]');
  // Drag the last note two steps (a line and a space) up: F4 → A4
  const box = await page.locator("#staff .note-target").nth(1).boundingBox();
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - 5, { steps: 2 });
  await page.mouse.move(x, y - 10, { steps: 2 });
  await page.mouse.up();
  assert.equal(await events(), "D4 A4");
  assert.match(await page.textContent("#edit-label"), /^A4/); // the dragged note is selected, to fine-tune with ▲ ▼
  assert.deepEqual(errors, []);
  await page.close();
});

test("notes can be coloured by pitch", async () => {
  await openApp();
  for (const midi of [60, 62]) await page.click(`.key[data-midi="${midi}"]`);
  await more();
  await page.check("#colours");
  assert.equal(await page.locator("#piano.coloured").count(), 1);
  const fills = await page.evaluate(() => [...document.querySelectorAll("#staff .vf-notehead")].map((h) => h.querySelector("[fill]")?.getAttribute("fill") ?? h.getAttribute("fill")));
  assert.deepEqual(fills, ["#e03131", "#e8590c"]);
  assert.deepEqual(errors, []);
  await page.close();
});

test("the app opens without errors", async () => {
  await openApp();
  assert.equal(await page.title(), "Play Notes");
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
  await page.click("#clear"); // 🗑️ on the top bar
  assert.equal(await staffNotes(), 0);
  assert.deepEqual(errors, []);
  await page.close();
});

test("every change can be undone and redone, and the staff is kept for next time", async () => {
  await openApp();
  for (const midi of [60, 62, 64]) await page.click(`.key[data-midi="${midi}"]`);
  await page.locator("#staff .note-target").nth(1).click();
  await page.click('#edit-bar [data-edit="up"]'); // D4 → E4
  await page.click('#edit-bar [data-edit="done"]');
  assert.equal(await events(), "C4 E4 E4");
  await page.click("#clear"); // 🗑️ on the top bar
  assert.equal(await events(), "");
  await page.click("#undo"); // the notes come back
  assert.equal(await events(), "C4 E4 E4");
  await page.keyboard.press("Control+z"); // the change of D4 is undone
  assert.equal(await events(), "C4 D4 E4");
  await page.keyboard.press("Control+y");
  assert.equal(await events(), "C4 E4 E4");
  await page.keyboard.press("Control+Shift+z"); // and the clearing again
  assert.equal(await events(), "");
  assert.equal(await page.isDisabled("#redo"), true);
  await page.click("#undo");
  // After a reload the staff is still there.
  await page.reload();
  await page.waitForFunction(() => window.nsp);
  assert.equal(await events(), "C4 E4 E4");
  assert.deepEqual(errors, []);
  await page.close();
});

test("a damaged saved staff does not break the app", async () => {
  await openApp();
  await page.evaluate(() =>
    localStorage.setItem("playnotes-player", JSON.stringify({ song: { parts: [{ clef: "treble", events: [{ notes: [{ letter: "X" }], duration: "q" }] }] } }))
  );
  await page.reload();
  await page.waitForFunction(() => window.nsp);
  assert.equal(await events(), "");
  assert.equal(await page.locator("#staff svg").count(), 1);
  assert.deepEqual(errors, []);
  await page.close();
});

test("note length and octave controls", async () => {
  await openApp();
  await page.click('#duration [data-value="h"]');
  await page.keyboard.press("x"); // octave up: the home row now starts at C5
  await page.keyboard.press("a");
  const event = await page.evaluate(() => nsp.state.song.parts[0].events[0]);
  assert.equal(`${event.notes[0].letter}${event.notes[0].octave}/${event.duration}`, "C5/h");
  assert.equal(await page.textContent("#octave"), "C5");
  await page.close();
});

test("a rest can be added", async () => {
  await openApp();
  await page.click('.key[data-midi="60"]');
  await page.click("#rest");
  await page.click('.key[data-midi="62"]');
  assert.equal(await events(), "C4 R D4");
  assert.equal(await staffNotes(), 3);
  assert.deepEqual(errors, []);
  await page.close();
});

test("a note on the staff can be tapped and changed", async () => {
  await openApp();
  for (const midi of [60, 62, 64]) await page.click(`.key[data-midi="${midi}"]`);
  await page.locator("#staff .note-target").nth(1).click();
  assert.deepEqual(await page.evaluate(() => nsp.state.selected), { part: 0, index: 1 });
  assert.equal(await page.locator("#edit-bar").isVisible(), true);
  await page.click('[data-edit="up"]'); // D4 → E4
  await page.click('[data-edit="#"]'); // E#4
  await page.click('[data-length="h"]');
  assert.equal(await events(), "C4 E#4 E4");
  assert.equal(await page.evaluate(() => nsp.state.song.parts[0].events[1].duration), "h");
  await page.keyboard.press("ArrowDown"); // E#4 → D4
  assert.equal(await events(), "C4 D4 E4");
  await page.keyboard.press("ArrowRight"); // select the next note
  await page.keyboard.press("Delete");
  assert.equal(await events(), "C4 D4");
  // With a note selected, a piano key replaces it and the next note is selected.
  await page.locator("#staff .note-target").nth(0).click();
  await page.click('.key[data-midi="67"]');
  assert.equal(await events(), "G4 D4");
  assert.deepEqual(await page.evaluate(() => nsp.state.selected), { part: 0, index: 1 });
  await page.click('[data-edit="rest"]');
  assert.equal(await events(), "G4 R");
  await page.keyboard.press("Escape");
  assert.equal(await page.evaluate(() => nsp.state.selected), null);
  assert.equal(await page.locator("#edit-bar").isVisible(), false);
  assert.deepEqual(errors, []);
  await page.close();
});

test("tapping an empty spot on the staff adds a note there", async () => {
  await openApp();
  const stave = await page.locator("#staff .vf-stave").first().boundingBox();
  const y = stave.y + stave.height / 2;
  // A faint note head shows which note a tap would add.
  await page.mouse.move(stave.x + 300, y);
  const preview = await page.textContent("#staff .staff-ghost text");
  assert.match(preview, /^[A-G]$/);
  await page.mouse.click(stave.x + 300, y);
  const first = await events();
  assert.equal(first.length, 2);
  assert.equal(first[0], preview);
  // Lower on the staff, to the right: a lower note after the first one.
  const after = await page.locator("#staff .note-target").first().boundingBox();
  await page.mouse.click(after.x + after.width + 80, y + 20);
  const two = (await events()).split(" ");
  assert.equal(two.length, 2);
  assert.equal(two[0], first);
  // Left of the first note: it goes before it.
  const firstBox = await page.locator("#staff .note-target").first().boundingBox();
  await page.mouse.click(firstBox.x - 15, y - 20);
  const three = (await events()).split(" ");
  assert.equal(three.length, 3);
  assert.deepEqual(three.slice(1), two);
  assert.deepEqual(errors, []);
  await page.close();
});

test("dotted notes can be written and changed", async () => {
  await openApp();
  const lengths = () => page.evaluate(() => nsp.state.song.parts[0].events.map((e) => e.duration).join(" "));
  await page.click('#duration [data-value="h"]');
  await page.click("#dot");
  assert.equal(await page.getAttribute("#dot", "aria-pressed"), "true");
  await page.click('.key[data-midi="67"]'); // G4, dotted half
  await page.click("#dot"); // dot off again
  await page.click('#duration [data-value="q"]');
  await page.click('.key[data-midi="69"]'); // A4, quarter
  assert.equal(await lengths(), "h. q");
  assert.equal(await page.locator("#staff .vf-stavenote").count(), 2);
  // The edit bar adds or removes the dot, and changing the length keeps it.
  await page.locator("#staff .note-target").nth(1).click();
  await page.click('#edit-bar [data-edit="dot"]');
  assert.equal(await lengths(), "h. q.");
  assert.match(await page.textContent("#edit-label"), /dotted quarter/);
  await page.click('#edit-bar [data-length="8"]');
  assert.equal(await lengths(), "h. 8.");
  await page.keyboard.press("."); // the . key does the same
  assert.equal(await lengths(), "h. 8");
  assert.deepEqual(errors, []);
  await page.close();
});

test("sixteenth notes are written from the staff's own toolbar and beamed", async () => {
  await openApp();
  // The length buttons sit under the staff, next to where you write.
  assert.equal(await page.locator(".staff-card #duration").count(), 1);
  await page.click('#duration [data-value="16"]');
  for (const midi of [60, 62, 64, 65]) await page.click(`.key[data-midi="${midi}"]`);
  const lengths = await page.evaluate(() => nsp.state.song.parts[0].events.map((e) => e.duration).join(" "));
  assert.equal(lengths, "16 16 16 16");
  assert.equal(await page.locator("#staff .vf-beam").count(), 1); // one beam joins the four
  // While a note is selected, the edit bar takes the toolbar's place.
  await page.locator("#staff .note-target").first().click();
  assert.equal(await page.isVisible("#write-bar"), false);
  await page.click('#edit-bar [data-edit="done"]');
  assert.equal(await page.isVisible("#write-bar"), true);
  assert.deepEqual(errors, []);
  await page.close();
});

test("key signatures and ties: sharps are written once, long notes are tied over the bar line", async () => {
  await openApp();
  await page.evaluate(() => {
    const n = (letter, accidental, octave) => ({ letter, accidental, octave });
    nsp.setSong({ key: "G", time: { beats: 4, unit: 4 }, parts: [{ clef: "treble", events: [
      { notes: [n("F", "#", 4)], duration: "h." }, // in the key: no sign
      { notes: [n("F", "", 4)], duration: "h" }, // a natural, and tied over the bar line
      { notes: [n("F", "", 4)], duration: "h" }, // a new bar: the tie does not carry the natural, so it is written again
      { notes: [n("F", "", 4)], duration: "q" }, // in the same bar it holds: no sign
    ] }] });
  });
  assert.equal(await page.locator("#staff .vf-keysignature").count(), 1);
  assert.equal(await page.locator("#staff .vf-stavenote").count(), 5); // the tied note is drawn twice
  assert.equal(await page.locator("#staff .vf-stavetie").count(), 1);
  // Two naturals (U+E261 is the natural sign in the music font).
  assert.equal(await page.evaluate(() => document.querySelector("#staff svg").textContent.split("\uE261").length - 1), 2);
  // Tapping the F line in G major writes an F sharp; so does the piano's black key.
  await page.click("#clear"); // 🗑️ on the top bar
  await page.evaluate(() => nsp.setSong({ key: "G", parts: [{ clef: "treble", events: [] }] }));
  await page.click('.key[data-midi="66"]');
  assert.equal(await events(), "F#4");
  await page.click('.key[data-midi="70"]');
  assert.equal(await events(), "F#4 A#4");
  assert.deepEqual(errors, []);
  await page.close();
});

test("the More menu: key, moving all notes, and the speed", async () => {
  await openApp();
  for (const midi of [60, 64, 67]) await page.click(`.key[data-midi="${midi}"]`);
  await more();
  await page.selectOption("#key", "G");
  assert.equal(await page.evaluate(() => nsp.state.song.key), "G");
  assert.equal(await page.locator("#staff .vf-keysignature").count(), 1);
  await more();
  await page.click('[data-transpose="1"]');
  await page.click('[data-transpose="1"]');
  assert.equal(await events(), "D4 F#4 A4");
  assert.equal(await page.evaluate(() => nsp.state.song.key), "A"); // G major moved up a whole step
  await page.click('[data-transpose="-12"]');
  assert.equal(await events(), "D3 F#3 A3");
  await page.click("#undo");
  assert.equal(await events(), "D4 F#4 A4");
  // Half speed plays at half the song's tempo; the tempo itself stays, and Play shows the speed.
  await more();
  await page.click('#speed [data-speed="0.5"]');
  assert.equal(await page.evaluate(() => nsp.state.speed), 0.5);
  assert.equal(await page.inputValue("#tempo"), "100");
  assert.equal((await page.textContent("#play")).trim(), "▶ Play · ½×");
  // Faster than the song, too.
  await page.click('#speed [data-speed="1.5"]');
  assert.equal(await page.evaluate(async () => (await import("/js/app.js")).playBpm()), 150);
  assert.equal((await page.textContent("#play")).trim(), "▶ Play · 1½×");
  await page.click('#speed [data-speed="1"]');
  assert.equal((await page.textContent("#play")).trim(), "▶ Play");
  assert.deepEqual(errors, []);
  await page.close();
});

test("shortcuts: 1–5 note length, . dotted, R rest, space play", async () => {
  await openApp();
  const lengths = () => page.evaluate(() => nsp.state.song.parts[0].events.map((e) => e.duration).join(" "));
  await page.keyboard.press("2"); // half
  await page.keyboard.press("a");
  await page.keyboard.press(".");
  await page.keyboard.press("5"); // sixteenth, dotted
  await page.keyboard.press("s");
  await page.keyboard.press(".");
  await page.keyboard.press("3");
  await page.keyboard.press("r"); // a quarter rest
  assert.equal(await lengths(), "h 16. q");
  assert.equal(await events(), "C4 D4 R");
  await page.locator("#staff .note-target").first().click();
  await page.keyboard.press("4"); // the selected note becomes an eighth
  assert.equal(await lengths(), "8 16. q");
  await page.keyboard.press("Escape");
  await page.keyboard.press(" ");
  await page.waitForFunction(() => nsp.state.playing);
  await page.keyboard.press(" ");
  assert.equal(await page.evaluate(() => nsp.state.playing), false);
  assert.deepEqual(errors, []);
  await page.close();
});

test("the staff scrolls to the note just written, also on a lower row", async () => {
  await openApp();
  for (let i = 0; i < 80; i++) await page.click(`.key[data-midi="${[60, 62, 64, 65, 67][i % 5]}"]`);
  const view = await page.evaluate(() => {
    const staff = document.querySelector("#staff");
    const targets = staff.querySelectorAll(".note-target");
    const box = targets[targets.length - 1].getBoundingClientRect(), frame = staff.getBoundingClientRect();
    return { scrolls: staff.scrollHeight > staff.clientHeight, inside: box.top >= frame.top && box.bottom <= frame.bottom };
  });
  assert.equal(view.scrolls, true); // the staff is taller than its box
  assert.equal(view.inside, true);
  assert.deepEqual(errors, []);
  await page.close();
});

test("editing fixes: replacing a selected range, undo keeps the song's score, chords after undo", async () => {
  await openApp();
  for (const midi of [60, 62, 64, 65]) await page.click(`.key[data-midi="${midi}"]`);
  // The piano replaces the first of two selected notes, then selects just the next one.
  const targets = page.locator("#staff .note-target");
  await targets.nth(0).click();
  await targets.nth(1).click({ modifiers: ["Shift"] });
  await page.click('.key[data-midi="67"]');
  assert.deepEqual(await page.evaluate(() => nsp.state.selected), { part: 0, index: 1 });
  await page.click('[data-edit="up"]');
  assert.equal(await events(), "G4 E4 E4 F4");
  // Undo brings back which song it was, so its best score goes to the right one.
  await page.evaluate(() => nsp.setSong({ parts: [{ clef: "treble", events: [{ notes: [{ letter: "C", accidental: "", octave: 4 }], duration: "q" }] }] }, "twinkle"));
  await page.click("#clear"); // 🗑️ on the top bar
  assert.equal(await page.evaluate(() => nsp.state.songId), null);
  await page.click("#undo");
  assert.equal(await page.evaluate(() => nsp.state.songId), "twinkle");
  // A key held over an undo: the next key is a new note, not lost in the undone chord.
  await page.click("#clear"); // 🗑️ on the top bar
  await page.keyboard.down("a"); // C4, held
  await page.click("#undo");
  await page.keyboard.press("d"); // E4
  await page.keyboard.up("a");
  assert.equal(await events(), "E4");
  assert.deepEqual(errors, []);
  await page.close();
});

test("the app works when the browser blocks storage", async () => {
  await newPage();
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", { get: () => { throw new DOMException("blocked", "SecurityError"); } })
  );
  await page.goto(URL);
  await page.waitForFunction(() => window.nsp);
  await page.click('.key[data-midi="60"]');
  assert.equal(await events(), "C4");
  assert.deepEqual(errors, []);
  await page.close();
});
