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
// The notes of one part as text, e.g. "C4 D4+F4 R" (R is a rest).
const events = (part = 0) =>
  page.evaluate(
    (p) =>
      nsp.state.song.parts[p].events
        .map((e) => (e.notes.length ? e.notes.map((n) => n.letter + n.accidental + n.octave).join("+") : "R"))
        .join(" "),
    part
  );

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

test("every change can be undone and redone, and the staff is kept for next time", async () => {
  await openApp();
  for (const midi of [60, 62, 64]) await page.click(`.key[data-midi="${midi}"]`);
  await page.locator("#staff .note-target").nth(1).click();
  await page.click('#edit-bar [data-edit="up"]'); // D4 → E4
  await page.click('#edit-bar [data-edit="done"]');
  assert.equal(await events(), "C4 E4 E4");
  await page.click("#clear");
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
  await page.evaluate(() => (window.firstSvg = document.querySelector("#staff svg")));
  await page.click("#play");
  await page.waitForFunction(() => nsp.state.highlight >= 3);
  // The playing note is lit, without drawing the whole staff again.
  assert.equal(await page.locator("#staff .vf-stavenote.playing").count(), 1);
  assert.ok(await page.evaluate(() => document.querySelector("#staff svg") === firstSvg));
  await page.waitForFunction(() => nsp.state.highlight === -1, null, { timeout: 5000 });
  assert.equal(await page.locator("#staff .playing").count(), 0);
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

test("a held key keeps sounding until it is let go, like a real piano", async () => {
  await openApp();
  await page.click(".settings summary");
  await page.selectOption("#sound", "synth");
  // Note when sounds start and stop.
  await page.evaluate(() => {
    window.sounds = [];
    const proto = Tone.PolySynth.prototype;
    const attack = proto.triggerAttack, release = proto.triggerRelease;
    proto.triggerAttack = function (...a) { sounds.push("on"); return attack.apply(this, a); };
    proto.triggerRelease = function (...a) { sounds.push("off"); return release.apply(this, a); };
  });
  const sounds = () => page.evaluate(() => sounds.join(" "));
  const center = async (midi) => {
    const box = await page.locator(`.key[data-midi="${midi}"]`).boundingBox();
    return [box.x + box.width / 2, box.y + box.height * 0.85];
  };
  await page.mouse.move(...(await center(60)));
  await page.mouse.down();
  await page.waitForFunction(() => sounds.length === 1);
  await page.waitForTimeout(400); // still held: no release yet
  assert.equal(await sounds(), "on");
  assert.equal(await page.locator('.key[data-midi="60"].active').count(), 1);
  await page.mouse.move(...(await center(62)), { steps: 4 }); // slide to D4: a glissando
  await page.waitForFunction(() => sounds.length === 3);
  assert.equal(await sounds(), "on off on");
  await page.mouse.up();
  assert.equal(await sounds(), "on off on off");
  assert.equal(await page.locator(".key.active").count(), 0);
  // The computer keyboard holds notes the same way.
  await page.keyboard.down("e"); // D#4
  await page.waitForFunction(() => sounds.length === 5);
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.key[data-midi="63"].active').count(), 1);
  await page.keyboard.up("e");
  assert.equal(await sounds(), "on off on off on off");
  assert.equal(await events(), "C4 D4 D#4");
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

test("songs are drawn in bars, with their time signature", async () => {
  await openApp();
  await page.click('[data-tab="songs"]');
  await page.click('[data-song="happy-birthday"]');
  await page.click("#stop");
  assert.equal(await page.inputValue("#time"), "3/4");
  assert.equal(await page.locator("#staff .vf-timesignature").count(), 1);
  // A pickup bar and 8 full bars: 8 bar lines between them, plus the staff's own lines.
  assert.ok((await page.locator("#staff .vf-stavebarline").count()) >= 8);
  // A different time signature regroups the same notes.
  const before = await page.locator("#staff .vf-stavebarline").count();
  await page.selectOption("#time", "4/4");
  assert.notEqual(await page.locator("#staff .vf-stavebarline").count(), before);
  assert.deepEqual(errors, []);
  await page.close();
});

/** Count what the metronome and the instrument play (start a page with this before playing). */
async function listenToSounds() {
  await page.click(".settings summary");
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

test("metronome and count-in", async () => {
  await openApp();
  await listenToSounds();
  for (const midi of [60, 62, 64, 65]) await page.click(`.key[data-midi="${midi}"]`); // one bar of 4/4
  await page.evaluate(() => (heard.length = 0));
  await page.check("#metronome");
  await page.check("#count-in");
  await page.fill("#tempo", "600");
  await page.click("#play");
  await page.waitForFunction(() => nsp.state.highlight === 3);
  await page.waitForFunction(() => !nsp.state.playing, null, { timeout: 5000 });
  // A bar of clicks first, then a click with every note; the first beat of each bar is loud.
  assert.equal(await page.evaluate(() => heard.join(" ")), "TICK tick tick tick TICK note tick note tick note tick note");
  assert.deepEqual(errors, []);
  await page.close();
});

test("a loop plays its bars again and again", async () => {
  await openApp();
  for (const midi of [60, 62, 64, 65, 67, 69, 71, 72]) await page.click(`.key[data-midi="${midi}"]`); // two bars
  await page.check("#loop");
  assert.equal(await page.inputValue("#loop-to"), "2");
  await page.fill("#loop-from", "2");
  await page.dispatchEvent("#loop-from", "change");
  await page.fill("#tempo", "600");
  await page.evaluate(() => {
    window.seen = [];
    setInterval(() => nsp.state.highlight >= 0 && seen.at(-1) !== nsp.state.highlight && seen.push(nsp.state.highlight), 5);
  });
  await page.click("#play");
  await page.waitForFunction(() => seen.filter((i) => i === 4).length >= 2, null, { timeout: 5000 }); // bar 2 came round again
  await page.click("#stop");
  const seen = await page.evaluate(() => seen);
  assert.ok(seen.every((i) => i >= 4 && i <= 7), `only bar 2 plays: ${seen}`);
  assert.equal(await page.evaluate(() => nsp.state.playing), false);
  assert.deepEqual(errors, []);
  await page.close();
});

test("practice mode waits for the right key", async () => {
  await openApp();
  for (const midi of [60, 62, 64]) await page.click(`.key[data-midi="${midi}"]`);
  await page.click("#practice");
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

test("a link carries the notes, and they can be saved as MIDI or a picture", async () => {
  await openApp();
  await page.click('[data-tab="songs"]');
  await page.click('[data-song="amazing-grace"]');
  await page.click("#stop");
  const link = await page.evaluate(async () => (await import("/js/share.js")).linkFor(nsp.state.song, 72));
  const original = await events();
  // Downloads
  for (const [button, name] of [["#export-midi", "notes.mid"], ["#export-png", "notes.png"]]) {
    await page.click("#share-menu summary");
    const [file] = await Promise.all([page.waitForEvent("download"), page.click(button)]);
    assert.equal(file.suggestedFilename(), name);
  }
  await page.close();
  // A new visitor opens the link.
  page = await browser.newPage();
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(link);
  await page.waitForFunction(() => window.nsp);
  assert.equal(await events(), original);
  assert.equal(await page.inputValue("#tempo"), "72");
  assert.equal(await page.inputValue("#time"), "3/4");
  assert.equal(await page.evaluate(() => location.hash), ""); // a reload keeps the visitor's own changes
  assert.deepEqual(errors, []);
  await page.close();
});

test("the sound can be switched to the synthesizer", async () => {
  await openApp();
  await page.click(".settings summary");
  await page.selectOption("#sound", "synth");
  await page.click('.key[data-midi="60"]');
  await page.selectOption("#sound", "piano");
  await page.click('.key[data-midi="64"]');
  assert.equal(await events(), "C4 E4");
  assert.deepEqual(errors, []);
  await page.close();
});

test("a song from the list is loaded and played", async () => {
  await openApp();
  await page.click('[data-tab="songs"]');
  assert.ok((await page.locator(".song").count()) >= 8);
  await page.click('.song[data-song="ode-to-joy"]');
  assert.equal(await page.inputValue("#tempo"), "100");
  assert.match(await events(0), /^E4 E4 F4 G4/);
  assert.match(await events(1), /^C3\+E3\+G3 /);
  await page.waitForFunction(() => nsp.state.highlight >= 1);
  await page.click("#stop");
  await page.click('.song[data-song="fur-elise"]');
  assert.equal(await page.evaluate(() => nsp.state.song.parts.length), 1);
  assert.match(await events(), /^E5 D#5 E5/);
  assert.equal(await page.locator(".song.selected").count(), 1);
  // Stop right away, while the song may still be starting: it must not start afterwards.
  await page.click("#stop");
  await page.waitForTimeout(1500);
  assert.equal(await page.evaluate(() => nsp.state.highlight), -1);
  assert.deepEqual(errors, []);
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

test("the piano sample is read as two parts played together", async () => {
  await openApp();
  await page.click('[data-tab="image"]');
  await page.click("#sample-piano");
  await page.waitForFunction(() => /Found/.test(document.querySelector("#image-status").textContent));
  assert.match(await page.textContent("#image-status"), /played as 2 parts together\.$/);
  assert.deepEqual(await page.evaluate(() => nsp.state.song.parts.map((p) => p.clef)), ["treble", "bass"]);
  assert.equal(await page.locator("#staff .vf-stave").count() % 2, 0);
  // Play it fast: the highlight moves through both staves and stops at the end.
  await page.fill("#tempo", "600");
  await page.click("#play");
  await page.waitForFunction(() => nsp.state.highlight >= 2);
  await page.waitForFunction(() => nsp.state.highlight === -1, null, { timeout: 15000 });
  assert.deepEqual(errors, []);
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
  {
    name: "grand staff",
    rows: [
      [{ clef: "treble", notes: "E4/q D4 C4 D4" }, { clef: "bass", notes: "C3/h G2" }],
      [{ clef: "treble", notes: "E4/q E4 E4/h" }, { clef: "bass", notes: "C3+E3+G3/w" }],
    ],
    want: "E4/q D4/q C4/q D4/q E4/q E4/q E4/h",
    wantParts: ["E4/q D4/q C4/q D4/q E4/q E4/q E4/h", "C3/h G2/h C3+E3+G3/w"],
  },
  {
    name: "dotted notes",
    notes: "G4/h. A4/q B4/q. C5/8 D5/q. E5/8 F4/w. A4/h C4/q. D4/8 B4/h. G5/q",
    want: "G4/h. A4/q B4/q. C5/8 D5/q. E5/8 F4/w. A4/h C4/q. D4/8 B4/h. G5/q",
  },
  { name: "dotted chords and beams", beam: true, notes: "C4+E4+G4/h. F4+A4/q G4/8. A4/8 B4/q. C5/8", want: "C4+E4+G4/h. F4+A4/q G4/8. A4/8 B4/q. C5/8" },
  { name: "dotted bass notes", clef: "bass", notes: "C3/h. E3/q G2/q. A2/8 F3/h.", want: "C3/h. E3/q G2/q. A2/8 F3/h." },
  { name: "sixteenths, beamed", beam: true, notes: "C5/16 D5 E5 F5 G4/16 A4 B4 C5 E4/8 F4/16 G4 D5/q", want: "C5/16 D5/16 E5/16 F5/16 G4/16 A4/16 B4/16 C5/16 E4/8 F4/16 G4/16 D5/q" },
  // Flags on up stems. (VexFlow draws flags on down stems squeezed against the head,
  // unlike printed music, so those are tested with beams above.)
  { name: "sixteenths with flags", notes: "E4/16 G4/q A4/16 D4/8 F4/16 A4/q. C5/16", want: "E4/16 G4/q A4/16 D4/8 F4/16 A4/q. C5/16" },
  { name: "sixteenths with down stems, beamed", beam: true, notes: "D5/16 C5 B4 A4 G5/16 F5 E5 D5 C5/q", want: "D5/16 C5/16 B4/16 A4/16 G5/16 F5/16 E5/16 D5/16 C5/q" },
  { name: "dotted eighth and sixteenth", beam: true, notes: "G4/8. A4/16 B4/8. C5/16 E5/8. D5/16 C5/q", want: "G4/8. A4/16 B4/8. C5/16 E5/8. D5/16 C5/q" },
  { name: "rests", notes: "R/w R/h C4/q R/q E4/8 R/8 R/16 G4/16 R/q. A4/8 R/8. F4/16 C5/q", want: "R/w R/h C4/q R/q E4/8 R/8 R/16 G4/16 R/q. A4/8 R/8. F4/16 C5/q" },
  { name: "rests between accidentals", key: "D", notes: "D4/q Bb4/q R/q F#4/q Cn5/h R/h R/8 G4/8 E4/q", want: "D4/q Bb4/q R/q F#4/q C5/h R/h R/8 G4/8 E4/q" },
  {
    name: "rests in both hands",
    rows: [[{ clef: "treble", notes: "E4/q R/q G4/h" }, { clef: "bass", notes: "R/h C3/q R/8 E3/8" }]],
    want: "E4/q R/q G4/h",
    wantParts: ["E4/q R/q G4/h", "R/h C3/q R/8 E3/8"],
  },
  { name: "rests in a photo", photo: { angle: -2, blur: 1.2 }, scale: 1.6, clef: "bass", notes: "C3/q R/h E3/h R/q. G2/8 R/8 F3/h R/w D3/q", want: "C3/q R/h E3/h R/q. G2/8 R/8 F3/h R/w D3/q" },
  { name: "small picture", scale: 0.7, notes: "C4 E4 G4 C5 A4/h F4", want: "C4/q E4/q G4/q C5/q A4/h F4/h" },
  { name: "small picture with sixteenths", scale: 0.7, notes: "E4/16 G4/q A4/16 D4/8 F4/16 A4/q. C5/16 R/16 A4/16", want: "E4/16 G4/q A4/16 D4/8 F4/16 A4/q. C5/16 R/16 A4/16" },
  { name: "small picture with beamed sixteenths", scale: 0.7, beam: true, notes: "C5/16 D5 E5 F5 G4/16 A4 B4 C5 E4/8 F4/16 G4 D5/q", want: "C5/16 D5/16 E5/16 F5/16 G4/16 A4/16 B4/16 C5/16 E4/8 F4/16 G4/16 D5/q" },
  { name: "large picture", scale: 2.2, notes: "C4 E4 G4 C5 A4/h F#4", want: "C4/q E4/q G4/q C5/q A4/h F#4/h" },
  { name: "dotted photo", photo: { angle: 1 }, scale: 1.6, notes: "E4/q. D4/8 C4/h G4/h. E4/q", want: "E4/q. D4/8 C4/h G4/h. E4/q" },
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
      if (score.wantParts) assert.deepEqual(result.parts, score.wantParts);
    });
  }
  await page.close();
});
