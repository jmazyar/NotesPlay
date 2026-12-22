// Browser tests of the app: the 🎤 Listen tab, a recording → notes on the staff.
// Run with:  cd dev && npm install && npx playwright install chromium && npm test
// (one file of several app-*.test.mjs, which run at the same time; shared helpers in app-helpers.mjs)
import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { useBrowser, page, errors, openApp, events } from "./app-helpers.mjs";

// "Mary Had a Little Lamb" at 100 beats a minute: E D C D E E E(half)
const BEAT = 0.6;
const MARY = [[64, BEAT], [62, BEAT], [60, BEAT], [62, BEAT], [64, BEAT], [64, BEAT], [64, 2 * BEAT]];

// A pretend microphone: Chromium hears this file (and allows the microphone without asking).
const microphone = join(tmpdir(), `play-notes-microphone-${process.pid}.wav`);
useBrowser({
  args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${microphone}%noloop`],
});

/** A WAV file of a hummed tune: [[MIDI number, seconds], ...], each note with a short breath after it. */
function wav(tune, rate = 22050) {
  const total = tune.reduce((sum, [, s]) => sum + s, 0) + 0.4;
  const samples = new Int16Array(Math.ceil(total * rate));
  let t = 0.2;
  for (const [midi, seconds] of tune) {
    const f = 440 * 2 ** ((midi - 69) / 12);
    const start = Math.round(t * rate), length = Math.round((seconds - 0.05) * rate);
    for (let i = 0; i < length; i++) {
      const envelope = Math.min(1, i / rate / 0.02, (length - i) / rate / 0.03);
      const phase = (2 * Math.PI * f * i) / rate;
      samples[start + i] = 9000 * envelope * (Math.sin(phase) + 0.4 * Math.sin(2 * phase));
    }
    t += seconds;
  }
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + samples.byteLength, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // one channel
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(samples.byteLength, 40);
  return Buffer.concat([header, Buffer.from(samples.buffer)]);
}

writeFileSync(microphone, wav(MARY, 44100));

test("a recording of a tune is written on the staff, at its tempo", async () => {
  await openApp();
  await page.click('[data-tab="listen"]');
  assert.equal(await page.isVisible("#listen-record"), true);
  const tune = MARY;
  await page.setInputFiles("#listen-file", { name: "mary.wav", mimeType: "audio/wav", buffer: wav(tune) });
  await page.waitForFunction(() => /Heard/.test(document.querySelector("#listen-status").textContent));
  assert.equal(await events(), "E4 D4 C4 D4 E4 E4 E4");
  assert.equal(await page.evaluate(() => nsp.state.song.parts[0].events.map((e) => e.duration).join(" ")), "q q q q q q h");
  const tempo = Number(await page.inputValue("#tempo"));
  assert.ok(Math.abs(tempo - 100) <= 3, `the tempo is guessed: ${tempo}`); // the song is played back at the speed it was sung
  // With the tempo given, it is used as it is: the same tune is now eighths and a quarter.
  await page.fill("#listen-tempo", "50");
  await page.setInputFiles("#listen-file", { name: "mary.wav", mimeType: "audio/wav", buffer: wav(tune) });
  await page.waitForFunction(() => /50 beats/.test(document.querySelector("#listen-status").textContent));
  assert.equal(await page.evaluate(() => nsp.state.song.parts[0].events.map((e) => e.duration).join(" ")), "8 8 8 8 8 8 q");
  assert.deepEqual(errors, []);
  await page.close();
});

test("a tune sung into the microphone is written on the staff", async () => {
  await openApp();
  await page.click('[data-tab="listen"]');
  await page.click("#listen-record");
  await page.waitForFunction(() => /Recording/.test(document.querySelector("#listen-status").textContent));
  assert.equal(await page.getAttribute("#listen-record", "aria-pressed"), "true");
  await page.waitForTimeout(5500); // the tune lasts about 5 seconds
  await page.click("#listen-record"); // ■ Stop recording
  await page.waitForFunction(() => /Heard|No notes|Could not/.test(document.querySelector("#listen-status").textContent), null, { timeout: 10000 });
  assert.match(await page.textContent("#listen-status"), /Heard/);
  assert.equal(await events(), "E4 D4 C4 D4 E4 E4 E4");
  assert.equal(await page.getAttribute("#listen-record", "aria-pressed"), "false");
  assert.deepEqual(errors, []);
  await page.close();
});

test("a file that is not sound says so", async () => {
  await openApp();
  await page.click('[data-tab="listen"]');
  await page.setInputFiles("#listen-file", { name: "notes.txt", mimeType: "audio/wav", buffer: Buffer.from("not a sound") });
  await page.waitForFunction(() => document.querySelector("#listen-status").classList.contains("error"));
  assert.match(await page.textContent("#listen-status"), /Could not read/);
  await page.close();
});
