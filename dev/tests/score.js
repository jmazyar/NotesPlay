// score.js — runs inside the browser during the tests.
// Draws a little score with VexFlow on a canvas, then reads it back with the
// app's own recognizer (omr.js), so the tests need no image files.
//
// A score is written as text, for example:
//   { clef: "treble", key: "G", notes: "G4/q A4 B4 C5+E5/h F#4/8 F#4/8", beam: true }
// Each note: letter, optional accidental (# b n), octave, optional /duration.
// Notes joined with + form a chord. The duration carries over to the next notes.

window.renderAndRead = async function renderAndRead(score) {
  const { Renderer, Stave, StaveNote, Accidental, Formatter, Beam } = VexFlow;
  const scale = score.scale ?? 1;
  const rows = score.rows ?? [score.notes];
  const width = score.width ?? 900;
  const rowHeight = 130;

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round((rows.length * rowHeight + 30) * scale);
  const renderer = new Renderer(canvas, Renderer.Backends.CANVAS);
  const ctx = renderer.getContext();
  ctx.scale(scale, scale);
  ctx.setFillStyle("white");
  ctx.fillRect(0, 0, width, rows.length * rowHeight + 30);
  ctx.setFillStyle("black");

  rows.forEach((text, r) => {
    const stave = new Stave(10, 10 + r * rowHeight, width - 20).addClef(score.clef ?? "treble");
    if (score.key) stave.addKeySignature(score.key);
    stave.setContext(ctx).draw();
    let duration = "q";
    const notes = text.split(/\s+/).map((token) => {
      const [pitches, d] = token.split("/");
      if (d) duration = d;
      const parsed = pitches.split("+").map((p) => /^([A-G])(#|b|n)?(\d)$/.exec(p));
      const note = new StaveNote({
        clef: score.clef ?? "treble",
        keys: parsed.map((m) => `${m[1].toLowerCase()}/${m[3]}`),
        duration,
        autoStem: true,
      });
      parsed.forEach((m, i) => m[2] && note.addModifier(new Accidental(m[2]), i));
      return note;
    });
    const beams = score.beam ? Beam.generateBeams(notes) : [];
    Formatter.FormatAndDraw(ctx, stave, notes);
    beams.forEach((b) => b.setContext(ctx).draw());
  });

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
  return {
    message: result.message,
    clefs: result.staves.map((s) => s.clef),
    notes: result.events
      .map((chord) => chord.map((n) => `${n.letter}${n.accidental}${n.octave}`).join("+") + "/" + chord[0].duration)
      .join(" "),
    png: score.keepImage ? picture.toDataURL("image/png") : undefined,
  };
};
