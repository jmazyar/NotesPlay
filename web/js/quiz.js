// quiz.js — "Which note is this?": a note appears on a small staff, and you answer
// on the piano (any octave) or with its letter. A game to learn reading notes.
import { LETTERS, noteForStep, toMidi, fromMidi, prettyName } from "./music.js";
import { drawStaff } from "./staff.js";

/** The staff steps (0 = bottom line) to ask, per level: on the staff, or with ledger lines too. */
const LEVELS = { easy: [0, 8], hard: [-4, 12] };

/**
 * Set up the quiz in `panel`. playNote(note) sounds a note, flashKey(midi) shows a piano key.
 * Returns { start(), answerKey(midi) }.
 */
export function createQuiz(panel, { playNote, flashKey }) {
  const $ = (s) => panel.querySelector(s);
  const score = { right: 0, asked: 0, streak: 0, best: 0 };
  let note = null;
  let waiting = false; // between an answer and the next note
  let timer; // shows the next note after an answer

  for (const letter of LETTERS) {
    const button = document.createElement("button");
    button.textContent = letter;
    button.dataset.letter = letter;
    button.addEventListener("click", () => answer(letter === note?.letter, letter));
    $(".quiz-letters").append(button);
  }
  $("#quiz-clef").addEventListener("change", next);
  $("#quiz-level").addEventListener("change", next);

  function next() {
    clearTimeout(timer); // a new clef or level meanwhile: that note is shown already
    waiting = false;
    const [low, high] = LEVELS[$("#quiz-level").value];
    const clef = $("#quiz-clef").value;
    let fresh;
    do fresh = noteForStep(low + Math.floor(Math.random() * (high - low + 1)), clef);
    while (note && fresh.letter === note.letter && fresh.octave === note.octave); // never the same note twice
    note = fresh;
    drawStaff($("#quiz-staff"), { parts: [{ clef, events: [{ notes: [note], duration: "w" }] }] }, { showNames: false, width: 220 });
    $(".quiz-feedback").textContent = "";
    $(".quiz-feedback").className = "quiz-feedback";
  }

  /** `given`: what was chosen, to show it; `fromPiano`: the key sounded already. */
  function answer(right, given, fromPiano = false) {
    if (!note || waiting) return;
    waiting = true;
    score.asked++;
    if (right) {
      score.right++;
      score.streak++;
      score.best = Math.max(score.best, score.streak);
    } else {
      score.streak = 0;
    }
    const name = prettyName(note, false);
    const feedback = $(".quiz-feedback");
    feedback.className = `quiz-feedback ${right ? "right" : "wrong"}`;
    feedback.textContent = right ? `✓ Right, that is ${name}!` : `✗ Not quite: you chose ${given}, this is ${name}.`;
    flashKey(toMidi(note));
    if (!right || !fromPiano) playNote(note); // hear the right note
    $(".quiz-score").textContent =
      `${score.right} of ${score.asked} right` + (score.streak > 1 ? ` · 🔥 ${score.streak} in a row` : "");
    timer = setTimeout(next, right ? 800 : 1800);
  }

  return {
    start() {
      if (!note) next();
    },
    /** A piano key while the quiz is open: the right letter in any octave counts. */
    answerKey(midi) {
      if (!note) return;
      const right = (midi - toMidi(note)) % 12 === 0;
      answer(right, prettyName(fromMidi(midi), false), true);
    },
  };
}
