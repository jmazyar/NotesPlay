// Browser tests of the app: reading notes from pictures: the samples, files, and scores drawn with VexFlow.
// Run with:  cd dev && npm install && npx playwright install chromium && npm test
// (one file of several app-*.test.mjs, which run at the same time; shared helpers in app-helpers.mjs)
import { test } from "node:test";
import assert from "node:assert/strict";
import { useBrowser, page, errors, openApp, more, staffNotes, events, scoreHelper } from "./app-helpers.mjs";

useBrowser();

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

test("every sample picture is read correctly", async () => {
  await openApp();
  await page.click('[data-tab="image"]');
  const want = {
    "#sample-saints": "R C4 E4 F4 G4 R C4 E4 F4 G4 R C4 E4 F4 G4 E4 C4 E4 D4", // rests; no key signature
    "#sample-minuet": "D5 G4 A4 B4 C5 D5 G4 G4 E5 C5 D5 E5 F#5 G5 G4 G4 C5 D5 C5 B4 A4 B4 C5 B4 A4 G4 F#4 G4 A4 B4 G4 A4", // G major
    "#sample-bass": "C3 C3 G3 G3 A3 A3 G3 F3 F3 E3 E3 D3 D3 C3",
    "#sample-photo": "C4 D4 E4 C4 C4 D4 E4 C4 E4 F4 G4 E4 F4 G4",
    "#sample-dotted": "G4 A4 G4 E4 G4 A4 G4 E4 D5 D5 B4 C5 C5 G4",
    "#sample-flats": "A4 A4 Bb4 C5 C5 Bb4 A4 G4 F4 F4 G4 A4 A4 G4 G4", // F major: B is B flat
    "#sample-sharps": "D5 C#5 D5 C#5 D5 A4 C5 Bb4 G4 Bb3 D4 G4 A4 D4 F#4 A4 Bb4", // the natural ends the sharp
    "#sample-chords": "C4+E4+G4 F4+A4+C5 G4+B4+D5 C4+E4+G4 A4+C5+E5 F4+A4+C5 G4+B4+D5 G4+B4+D5 C4+E4+G4 C4+E4+G4",
  };
  // Chords low to high, however the reader lists their notes.
  const height = (n) => Number(n.at(-1)) * 7 + "CDEFGAB".indexOf(n[0]);
  const sorted = (text) => text.split(" ").map((chord) => chord.split("+").sort((a, b) => height(a) - height(b)).join("+")).join(" ");
  for (const [button, notes] of Object.entries(want)) {
    await page.evaluate(() => (document.querySelector("#image-status").textContent = ""));
    await page.click(button);
    await page.waitForFunction(() => /Found/.test(document.querySelector("#image-status").textContent), null, { timeout: 15000 });
    assert.equal(sorted(await events()), notes, button);
  }
  assert.deepEqual(errors, []);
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
  await more();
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
  await page.click("#crop-read"); // the crop view: read the whole picture
  await page.waitForFunction(() => /Found/.test(document.querySelector("#image-status").textContent));
  assert.equal(await staffNotes(), 28);
  // The input is emptied, so choosing the same picture again is noticed by the browser.
  assert.equal(await page.inputValue("#file"), "");
  await page.close();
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
  // A rest right after the clef is no key signature ("When the Saints": F stays F)
  { name: "rest after the clef", scale: 1.5, width: 760, notes: "R/q C4 E4 F4 G4/w", want: "R/q C4/q E4/q F4/q G4/w" },
  // A stem-down note right after the key signature: the key's ♯ is not the note's own
  { name: "key signature before a stem-down note", scale: 1.5, width: 760, key: "G", notes: "D5/q G4 E5 F5", want: "D5/q G4/q E5/q F#5/q" },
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
