// score.js — runs inside the browser during the tests.
// Draws a little score with VexFlow on a canvas, then reads it back with the
// app's own recognizer (omr.js), so the tests need no image files.
//
// A score is written as text, for example:
//   { clef: "treble", key: "G", notes: "G4/q A4 B4 C5+E5/h F#4/8 F#4/8", beam: true }
// Each note: letter, optional accidental (# b n), octave, optional /duration
// (w h q 8 16, with a "." for a dotted note: "q."). R is a rest: "R/h".
// Notes joined with + form a chord. The duration carries over to the next notes.
// A row can also be a list of parts drawn as one piano system (brace + line):
//   rows: [[{ clef: "treble", notes: "E4/q D4" }, { clef: "bass", notes: "C3/h" }]]

window.renderAndRead = async function renderAndRead(score) {
  const { Renderer, Stave, StaveNote, StaveConnector, Accidental, Formatter, Voice, Beam, Dot } = VexFlow;
  const scale = score.scale ?? 1;
  const width = score.width ?? 900;
  // Each row is a system: one stave, or several staves joined like piano music.
  const rows = (score.rows ?? [score.notes]).map((row) =>
    typeof row === "string" ? [{ clef: score.clef ?? "treble", notes: row }] : row
  );
  const staveGap = 100; // between the staves of one system
  const rowGap = 130; // between systems
  const height = rows.reduce((sum, row) => sum + (row.length - 1) * staveGap + rowGap, 0) + 30;

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const renderer = new Renderer(canvas, Renderer.Backends.CANVAS);
  const ctx = renderer.getContext();
  ctx.scale(scale, scale);
  ctx.setFillStyle("white");
  ctx.fillRect(0, 0, width, height);
  ctx.setFillStyle("black");

  const left = rows.some((row) => row.length > 1) ? 30 : 10; // room for the brace
  let y = 10;
  for (const row of rows) {
    const staves = row.map((part, i) => {
      const stave = new Stave(left, y + i * staveGap, width - left - 10).addClef(part.clef);
      if (score.key) stave.addKeySignature(score.key);
      return stave;
    });
    const startX = Math.max(...staves.map((s) => s.getNoteStartX()));
    staves.forEach((s) => s.setNoteStartX(startX).setContext(ctx).draw());
    if (staves.length > 1) {
      for (const type of ["brace", "singleLeft"]) {
        new StaveConnector(staves[0], staves.at(-1)).setType(type).setContext(ctx).draw();
      }
    }

    const voices = [];
    const beams = [];
    row.forEach((part, i) => {
      let duration = "q";
      const notes = part.notes.split(/\s+/).map((token) => {
        const [pitches, d] = token.split("/");
        if (d) duration = d;
        const rest = pitches === "R";
        const parsed = rest ? [] : pitches.split("+").map((p) => /^([A-G])(#|b|n)?(\d)$/.exec(p));
        const dots = duration.endsWith(".") ? 1 : 0;
        const note = new StaveNote({
          clef: part.clef,
          keys: rest ? [part.clef === "bass" ? "d/3" : "b/4"] : parsed.map((m) => `${m[1].toLowerCase()}/${m[3]}`),
          duration: duration.replace(".", "") + (rest ? "r" : ""),
          dots,
          autoStem: true,
        });
        if (dots) Dot.buildAndAttach([note], { all: true });
        parsed.forEach((m, k) => m[2] && note.addModifier(new Accidental(m[2]), k));
        return note;
      });
      if (score.beam) beams.push(...Beam.generateBeams(notes));
      const voice = new Voice().setMode(Voice.Mode.SOFT).addTickables(notes);
      voice.setStave(staves[i]);
      voices.push(voice);
    });
    // One formatter for all staves of the system, so notes that sound together line up.
    new Formatter().format(voices, staves[0].getNoteEndX() - startX - 10);
    voices.forEach((v, i) => v.draw(ctx, staves[i]));
    beams.forEach((b) => b.setContext(ctx).draw());
    y += (row.length - 1) * staveGap + rowGap;
  }

  // Optionally make it look like a phone photo: tilted, blurred, uneven light, grain.
  let picture = canvas;
  if (score.photo) {
    const { angle = 1, blur = 0.8, light = 0.35, noise = 18 } = score.photo;
    picture = document.createElement("canvas");
    picture.width = canvas.width;
    picture.height = canvas.height;
    const p = picture.getContext("2d");
    p.fillStyle = "#f2efe6";
    p.fillRect(0, 0, picture.width, picture.height);
    p.filter = `blur(${blur}px)`;
    p.translate(picture.width / 2, picture.height / 2);
    p.rotate((angle * Math.PI) / 180);
    p.translate(-picture.width / 2, -picture.height / 2);
    p.globalCompositeOperation = "multiply";
    p.drawImage(canvas, 0, 0);
    p.setTransform(1, 0, 0, 1, 0, 0);
    p.filter = "none";
    const shade = p.createLinearGradient(0, 0, picture.width, picture.height);
    shade.addColorStop(0, "rgba(0,0,0,0)");
    shade.addColorStop(1, `rgba(0,0,0,${light})`);
    p.fillStyle = shade;
    p.fillRect(0, 0, picture.width, picture.height);
    const data = p.getImageData(0, 0, picture.width, picture.height);
    let seed = 1;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < data.data.length; i += 4) {
      const n = (random() - 0.5) * noise;
      for (let c = 0; c < 3; c++) data.data[i + c] += n;
    }
    p.putImageData(data, 0, 0);
  }

  const { recognize } = await import("/js/omr.js");
  const image = picture.getContext("2d").getImageData(0, 0, picture.width, picture.height);
  const result = recognize(image, { clef: "auto" });
  const format = (part) =>
    part.events
      .map((e) => (e.notes.length ? e.notes.map((n) => `${n.letter}${n.accidental}${n.octave}`).join("+") : "R") + "/" + e.duration)
      .join(" ");
  const parts = result.song.parts;
  return {
    message: result.message,
    clefs: result.staves.map((s) => s.clef),
    notes: parts.length ? format(parts[0]) : "",
    parts: parts.map(format),
    png: score.keepImage ? picture.toDataURL("image/png") : undefined,
  };
};
