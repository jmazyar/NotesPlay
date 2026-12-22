// make-assets.mjs — draws the app icons (PNG) and the sample sheet music pictures.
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

// More samples, each showing something else the reader understands (all public domain).
const more = [
  // Rests and long notes: "When the Saints Go Marching In"
  ["saints", { rows: ["R/q C4 E4 F4 G4/w", "R/q C4 E4 F4 G4/w", "R/q C4 E4 F4 G4/h E4 C4 E4 D4/w"] }],
  // A key signature (G major: every F is F♯) and beamed eighth notes: Petzold's Minuet in G
  ["minuet", { key: "G", beam: true, rows: ["D5/q G4/8 A4 B4 C5 D5/q G4 G4", "E5/q C5/8 D5 E5 F5 G5/q G4 G4", "C5/q D5/8 C5 B4 A4 B4/q C5/8 B4 A4 G4", "F4/q G4/8 A4 B4 G4 A4/h."] }],
  // Bass clef: "Twinkle, Twinkle, Little Star", low
  ["bass", { clef: "bass", rows: ["C3/q C3 G3 G3 A3 A3 G3/h", "F3/q F3 E3 E3 D3 D3 C3/h"] }],
  // Dotted notes: "Silent Night" (Gruber), in C
  ["dotted", { rows: ["G4/q. A4/8 G4/q E4/h. G4/q. A4/8 G4/q E4/h.", "D5/h D5/q B4/h. C5/h C5/q G4/h."] }],
  // A key with a flat (F major: every B is B♭): "Ode to Joy" in F
  ["flats", { key: "F", rows: ["A4/q A4 B4 C5 C5 B4 A4 G4", "F4 F4 G4 A4 A4/q. G4/8 G4/h"] }],
  // Sharps, a flat and a natural written before the notes: the opening of "Für Elise", in slow
  // notes and a step lower, in G minor (the reader still misses ♯ on the D and G lines: D♯, G♯)
  ["sharps", { rows: ["D5/q C#5 D5 C#5 D5 A4 Cn5 Bb4", "G4/h Bb3/q D4 G4 A4/h D4/q F#4 A4 Bb4/h"] }],
  // Chords: three notes at once, C – F – G – C and back
  ["chords", { rows: ["C4+E4+G4/h F4+A4+C5 G4+B4+D5 C4+E4+G4", "A4+C5+E5/q F4+A4+C5 G4+B4+D5 G4+B4+D5 C4+E4+G4/h C4+E4+G4"] }],
  // Like a photo from a phone: tilted, a little blurred, unevenly lit ("Frère Jacques")
  ["photo", { photo: { angle: 2, blur: 0.7, light: 0.3, noise: 14 }, rows: ["C4/q D4 E4 C4 C4 D4 E4 C4", "E4 F4 G4/h E4/q F4 G4/h"] }],
];
for (const [name, score] of more) {
  const sample = await page.evaluate((s) => window.renderAndRead({ scale: 1.5, width: 760, keepImage: true, ...s }), score);
  let file = `samples/${name}.png`, data = sample.png;
  if (score.photo) {
    // A photo's grain makes a PNG huge (1 MB): a JPEG is a tenth of that, like a real photo.
    file = `samples/${name}.jpg`;
    data = await page.evaluate(async (png) => {
      const image = new Image();
      image.src = png;
      await image.decode();
      const canvas = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height });
      canvas.getContext("2d").drawImage(image, 0, 0);
      return canvas.toDataURL("image/jpeg", 0.8);
    }, data);
  }
  await writeFile(new URL(file, web), Buffer.from(data.split(",")[1], "base64"));
  console.log(`${name} sample reads as:`, sample.parts.join(" | "));
}

await browser.close();
server.close();
