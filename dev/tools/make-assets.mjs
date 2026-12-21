// make-assets.mjs — draws the app icons (PNG) and the sample sheet music image.
// Run it after changing icons/icon.svg or the sample melody:
//   cd dev && npm install && npx playwright install chromium && npm run assets
import { chromium } from "playwright";
import { readFile, writeFile } from "node:fs/promises";
import { startServer } from "../serve.mjs";

const web = new URL("../../web/", import.meta.url);
const server = await startServer(8765);
const browser = await chromium.launch();

// Icons: the SVG drawn at 192 and 512 pixels.
const svg = await readFile(new URL("icons/icon.svg", web), "utf8");
for (const size of [192, 512]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<body style="margin:0">${svg.replace("<svg ", `<svg width="${size}" height="${size}" `)}</body>`);
  await writeFile(new URL(`icons/icon-${size}.png`, web), await page.screenshot({ omitBackground: true }));
  await page.close();
}

// Sample: "Ode to Joy" (Beethoven, public domain), drawn with VexFlow.
const page = await browser.newPage();
await page.goto("http://127.0.0.1:8765/");
await page.addScriptTag({ path: new URL("../tests/score.js", import.meta.url).pathname });
const result = await page.evaluate(() =>
  window.renderAndRead({
    scale: 1.5,
    width: 760,
    rows: ["E4/q E4 F4 G4 G4 F4 E4 D4", "C4 C4 D4 E4 E4/h D4/h", "E4/q E4 F4 G4 G4 F4 E4 D4", "C4 C4 D4 E4 D4/h C4/h"],
    keepImage: true,
  })
);
await writeFile(new URL("samples/sample.png", web), Buffer.from(result.png.split(",")[1], "base64"));
console.log("Sample reads as:", result.notes);

// Piano sample: "Ode to Joy" with a left hand, on a grand staff (treble + bass).
const piano = await page.evaluate(() =>
  window.renderAndRead({
    scale: 1.5,
    width: 760,
    rows: [
      [
        { clef: "treble", notes: "E4/q E4 F4 G4 G4 F4 E4 D4" },
        { clef: "bass", notes: "C3+E3+G3/h C3+E3+G3 B2+D3+G3 B2+D3+G3" },
      ],
      [
        { clef: "treble", notes: "C4/q C4 D4 E4 E4/h D4/h" },
        { clef: "bass", notes: "A2+C3+E3/h A2+C3+E3 G2/h G2" },
      ],
      [
        { clef: "treble", notes: "E4/q E4 F4 G4 G4 F4 E4 D4" },
        { clef: "bass", notes: "C3+E3+G3/h C3+E3+G3 B2+D3+G3 B2+D3+G3" },
      ],
      [
        { clef: "treble", notes: "C4/q C4 D4 E4 D4/h C4/h" },
        { clef: "bass", notes: "A2+C3+E3/h F2+A2+C3 G2/h C3+E3+G3" },
      ],
    ],
    keepImage: true,
  })
);
await writeFile(new URL("samples/piano.png", web), Buffer.from(piano.png.split(",")[1], "base64"));
console.log("Piano sample reads as:", piano.parts);

await browser.close();
server.close();
