// screenshots.mjs — takes the pictures used in the README.
//   cd dev && npm run screenshots          (saves them in dev/screenshots)
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import { startServer } from "../serve.mjs";

const out = process.argv[2] ?? "screenshots";
await mkdir(out, { recursive: true });
const server = await startServer(8767);
const browser = await chromium.launch();

async function shoot(name, viewport, steps, deviceScaleFactor = 1) {
  const page = await browser.newPage({ viewport, deviceScaleFactor });
  await page.goto("http://127.0.0.1:8767/");
  await page.waitForFunction(() => window.nsp);
  await page.evaluate(() => document.fonts.ready);
  await steps(page);
  // A full-page picture is taken in pieces; a sticky header would show up in the middle.
  await page.addStyleTag({ content: ".app-header { position: static !important; }" });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
  await page.close();
  console.log(`${out}/${name}.png`);
}

const writeScale = async (page, root, scale) => {
  await page.click('[data-tab="scales"]');
  await page.selectOption("#root", root);
  await page.selectOption("#scale", scale);
  await page.click("#scale-write");
};

await shoot("desktop", { width: 1200, height: 860 }, async (page) => {
  await writeScale(page, "D", "major");
  await page.evaluate(() => { nsp.state.highlight = 2; nsp.render(); });
});

await shoot("phone", { width: 390, height: 844 }, async (page) => {
  await writeScale(page, "A", "minorPentatonic");
}, 2);

await shoot("image", { width: 1200, height: 860 }, async (page) => {
  await page.click('[data-tab="image"]');
  await page.click("#sample");
  await page.waitForFunction(() => /Found/.test(document.querySelector("#image-status").textContent));
});

await shoot("songs", { width: 1200, height: 860 }, async (page) => {
  await page.click('[data-tab="songs"]');
  await page.click('.song[data-song="canon-in-d"]');
  await page.click("#stop");
  await page.evaluate(() => { nsp.state.highlight = 3; nsp.render(); });
});

await browser.close();
server.close();
