// read-image.mjs — run the note recognizer on a PNG file, without a browser.
//   node dev/tools/read-image.mjs my-sheet-music.png [treble|bass]
// Handy for trying out changes to web/js/omr.js quickly.
import { readPng } from "./png.mjs";
import { recognize } from "../../web/js/omr.js";

const [file, clef = "auto"] = process.argv.slice(2);
if (!file) {
  console.log("Usage: node dev/tools/read-image.mjs picture.png [treble|bass]");
  process.exit(1);
}
const result = recognize(readPng(file), { clef });
console.log(result.message);
result.staves.forEach((staff, i) => {
  const key = Object.entries(staff.key ?? {}).map(([l, a]) => l + a).join(" ") || "none";
  console.log(`Staff ${i + 1}: ${staff.clef} clef, key signature: ${key}`);
  console.log("  " + staff.heads.map((h) => `${h.note.letter}${h.note.accidental}${h.note.octave}/${h.duration}`).join(" "));
});
