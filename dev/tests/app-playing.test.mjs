// Browser tests of the app: playing: Play and Stop, scales, songs, sounds, the metronome, Repeat, MIDI keyboards.
// Run with:  cd dev && npm install && npx playwright install chromium && npm test
// (one file of several app-*.test.mjs, which run at the same time; shared helpers in app-helpers.mjs)
import { test } from "node:test";
import assert from "node:assert/strict";
import { useBrowser, page, errors, URL, newPage, openApp, more, events, listenToSounds } from "./app-helpers.mjs";

useBrowser();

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
  await more();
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
  await more();
  await page.fill("#tempo", "60");
  await page.click("#scale-write");
  await page.click("#play");
  await page.waitForFunction(() => nsp.state.highlight >= 1);
  await page.click("#scale-play");
  assert.equal(await page.evaluate(() => nsp.state.highlight), -1);
  await page.close();
});

test("a held key keeps sounding until it is let go, like a real piano", async () => {
  await openApp();
  await page.click("#settings-toggle");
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
    const key = page.locator(`.key[data-midi="${midi}"]`);
    await key.scrollIntoViewIfNeeded(); // the staff is tall: the piano may be below the window
    const box = await key.boundingBox();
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
  await more();
  await page.selectOption("#time", "4/4");
  assert.notEqual(await page.locator("#staff .vf-stavebarline").count(), before);
  assert.deepEqual(errors, []);
  await page.close();
});

test("metronome and count-in", async () => {
  await openApp();
  await listenToSounds();
  for (const midi of [60, 62, 64, 65]) await page.click(`.key[data-midi="${midi}"]`); // one bar of 4/4
  await page.evaluate(() => (heard.length = 0));
  await more();
  await page.check("#metronome");
  await more();
  await page.check("#count-in");
  await more();
  await page.fill("#tempo", "600");
  await page.evaluate(() => {
    window.counts = [];
    const count = document.querySelector("#count");
    new MutationObserver(() => !count.hidden && counts.at(-1) !== count.textContent && counts.push(count.textContent))
      .observe(count, { childList: true, attributes: true, characterData: true, subtree: true });
  });
  await page.click("#play");
  await page.waitForFunction(() => nsp.state.highlight === 3);
  await page.waitForFunction(() => !nsp.state.playing, null, { timeout: 5000 });
  // A bar of clicks first, then a click with every note; the first beat of each bar is loud.
  assert.equal(await page.evaluate(() => heard.join(" ")), "TICK tick tick tick TICK note tick note tick note tick note");
  // The count-in is also shown, big over the staff, and gone once the music plays.
  assert.equal(await page.evaluate(() => counts.join(" ")), "1 2 3 4");
  assert.equal(await page.isHidden("#count"), true);
  assert.deepEqual(errors, []);
  await page.close();
});

test("a loop plays its bars again and again", async () => {
  await openApp();
  for (const midi of [60, 62, 64, 65, 67, 69, 71, 72]) await page.click(`.key[data-midi="${midi}"]`); // two bars
  await page.click("#loop"); // 🔁 Repeat, on the top bar
  assert.equal(await page.getAttribute("#loop", "aria-pressed"), "true");
  assert.equal(await page.inputValue("#loop-to"), "2");
  await more();
  await page.fill("#loop-from", "2");
  await page.dispatchEvent("#loop-from", "change");
  await more();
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

test("a selected note: Play starts from there", async () => {
  await openApp();
  for (const midi of [60, 62, 64, 65, 67, 69, 71, 72]) await page.click(`.key[data-midi="${midi}"]`);
  await page.locator("#staff .note-target").nth(5).click(); // A4
  assert.equal((await page.textContent("#play")).trim(), "▶ Play from here");
  await more();
  await page.fill("#tempo", "600");
  await page.evaluate(() => {
    window.seen = [];
    setInterval(() => nsp.state.highlight >= 0 && seen.at(-1) !== nsp.state.highlight && seen.push(nsp.state.highlight), 5);
  });
  await page.click("#play");
  await page.waitForFunction(() => !nsp.state.playing && seen.length, null, { timeout: 5000 });
  const seen = await page.evaluate(() => seen);
  assert.equal(seen[0], 5, `starts at the selected note: ${seen}`);
  assert.ok(seen.every((i) => i >= 5));
  // With 🔁 Repeat on, it repeats from the selected note.
  await page.click("#loop");
  assert.equal((await page.textContent("#play")).trim(), "▶ Play from here");
  await page.evaluate(() => (seen.length = 0));
  await page.click("#play");
  await page.waitForFunction(() => seen.filter((i) => i === 5).length >= 2, null, { timeout: 5000 }); // came round again
  await page.click("#stop");
  const repeated = await page.evaluate(() => seen);
  assert.ok(repeated.every((i) => i >= 5), `repeats from the selected note: ${repeated}`);
  // Repeat switched off while playing: it plays to the end and stops.
  await page.click("#play");
  await page.waitForFunction(() => nsp.state.playing);
  await page.click("#loop");
  await page.waitForFunction(() => !nsp.state.playing, null, { timeout: 5000 });
  await page.click('[data-edit="done"]');
  assert.equal((await page.textContent("#play")).trim(), "▶ Play");
  assert.deepEqual(errors, []);
  await page.close();
});

test("chords: hold a key and press others; a MIDI keyboard plays along", async () => {
  await newPage();
  // A pretend USB keyboard: the test plays it with window.midiKey(type, note).
  await page.addInitScript(() => {
    const input = { state: "connected", type: "input", onmidimessage: null };
    window.midiKey = (status, note) => input.onmidimessage({ data: [status, note, status === 0x90 ? 100 : 0] });
    navigator.requestMIDIAccess = async () => ({ inputs: new Map([["k", input]]), onstatechange: null });
  });
  await page.goto(URL);
  await page.waitForFunction(() => window.nsp);
  await page.keyboard.down("a"); // C4, held
  await page.waitForTimeout(150);
  await page.keyboard.press("d"); // E4 while C4 is held
  await page.keyboard.press("g"); // G4
  await page.keyboard.up("a");
  await page.waitForTimeout(150);
  await page.keyboard.press("f"); // nothing held any more: a new note
  assert.equal(await events(), "C4+E4+G4 F4");
  await page.click("#undo");
  assert.equal(await events(), "C4+E4+G4"); // the chord is undone in one go
  // The MIDI keyboard
  await page.click("#settings-toggle");
  await page.click("#midi-connect");
  await page.waitForFunction(() => document.querySelector("#midi-status").textContent.includes("connected"));
  await page.evaluate(() => midiKey(0x90, 72));
  await page.evaluate(() => midiKey(0x80, 72));
  assert.equal(await events(), "C4+E4+G4 C5");
  // Legato on a real piano: the next key goes down before the last comes up. Two notes, not a chord.
  await page.evaluate(() => midiKey(0x90, 74));
  await page.waitForTimeout(150);
  await page.evaluate(() => midiKey(0x90, 76));
  await page.evaluate(() => midiKey(0x80, 74));
  await page.evaluate(() => midiKey(0x80, 76));
  // Struck together: a chord.
  await page.evaluate(() => (midiKey(0x90, 60), midiKey(0x90, 64)));
  await page.evaluate(() => (midiKey(0x80, 60), midiKey(0x80, 64)));
  assert.equal(await events(), "C4+E4+G4 C5 D5 E5 C4+E4");
  assert.deepEqual(errors, []);
  await page.close();
});

test("the piano grows to have a key for every note of the song", async () => {
  await openApp();
  assert.equal(await page.locator(".key").count(), 37); // C3 … C6
  await page.evaluate(() =>
    nsp.setSong({ parts: [{ clef: "bass", events: [{ notes: [{ letter: "D", accidental: "", octave: 2 }], duration: "q" }] }] })
  );
  assert.equal(await page.locator('.key[data-midi="38"]').count(), 1); // D2
  assert.equal(await page.locator(".key").count(), 49); // C2 … C6
  // Practising that note: its key lights up, and playing it finishes.
  await page.click("#practice");
  await page.click("#practice-wait");
  assert.equal(await page.locator('.key.hint[data-midi="38"]').count(), 1);
  await page.click('.key[data-midi="38"]');
  assert.match(await page.textContent("#practice-hint"), /Well done/);
  await page.click("#undo"); // back to the empty staff: the usual piano again
  assert.equal(await page.locator(".key").count(), 37);
  assert.deepEqual(errors, []);
  await page.close();
});

test("the sound can be switched to the synthesizer", async () => {
  await openApp();
  await page.click("#settings-toggle");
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
