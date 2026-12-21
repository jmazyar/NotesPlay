// hints.js — a short, plain explanation of each option, for beginners.
// Pointing at an option (or tapping it, on a phone) shows its hint in one line
// under the staff, so nobody has to know what a "dotted quarter" is beforehand.

/** What every option means, by the element it belongs to. */
export const HINTS = {
  // Note lengths (new notes, and the selected note)
  '[data-value="w"], [data-length="w"]': "Whole note: 4 beats. Hold it while you count 1 2 3 4 — a whole bar in 4/4.",
  '[data-value="h"], [data-length="h"]': "Half note: 2 beats, half a whole note. Count 1 2.",
  '[data-value="q"], [data-length="q"]': "♩ Quarter note: 1 beat — the steady beat you tap your foot to.",
  '[data-value="8"], [data-length="8"]': "♪ Eighth note: ½ beat, two in one beat. Count 1-and. Eighths next to each other are joined by a beam.",
  '[data-value="16"], [data-length="16"]': "♬ Sixteenth note: ¼ beat, four in one beat. Count 1-e-and-a.",
  '#dot, [data-edit="dot"]': "• A dot makes a note one and a half times as long: a dotted half lasts 3 beats, a dotted quarter 1½.",
  '#rest, [data-edit="rest"]': "A rest is a silence: you play nothing for that long. It has the same lengths as notes.",
  // Changing a note
  '[data-edit="up"]': "▲ Moves the note one step up: to the next line or space of the staff (↑ key).",
  '[data-edit="down"]': "▼ Moves the note one step down: to the next line or space of the staff (↓ key).",
  '[data-edit="#"]': "♯ Sharp: the note is played one key higher — usually the black key to its right.",
  '[data-edit="b"]': "♭ Flat: the note is played one key lower — usually the black key to its left.",
  '[data-edit="n"]': "♮ Natural: the plain white key, without sharp or flat.",
  '[data-edit="more"]': "⇢ Adds the next note to the selection, to change several notes at once (Shift+→, or Shift-click a note).",
  '[data-edit="copy"]': "📋 Copies the selected notes (Ctrl+C). Then Paste puts them after the selected note, or at the end.",
  "#paste": "📋 Puts the copied notes at the end, or after the selected note (Ctrl+V).",
  '[data-edit="delete"]': "Removes the selected note (Delete key).",
  '[data-edit="done"]': "Done changing this note (Esc key).",
  // Playing
  "#play": "▶ Plays the notes on the staff (Space key). To start in the middle, tap a note first: Play then starts from there.",
  "#stop": "■ Stops playing.",
  "#tempo": "The song's own speed (tempo), in beats a minute: 60 is one beat a second. Speed plays it slower or faster than this.",
  '[data-speed="0.5"]': "🐢 Half the song's speed. Learn a new song slowly, then speed up.",
  '[data-speed="0.75"]': "Three quarters of the song's speed.",
  '[data-speed="1"]': "The song's own speed.",
  '[data-speed="1.25"]': "A quarter faster than the song's own speed.",
  '[data-speed="1.5"]': "🐇 One and a half times the song's speed: a challenge once you know the song.",
  "#clef": "Clef: the sign at the start of the staff. Treble is for higher notes (right hand), bass for lower notes (left hand).",
  "#time": "Time signature: the top number is how many beats a bar has, the bottom one which note gets the beat (4 = a quarter note).",
  "#key": "Key: the sharps or flats written at the start of each line, so they need not be written before every note.",
  "#colours": "Gives every note its own colour (C red, D orange, E yellow…), on the staff and on the piano keys, so you find them quickly.",
  "#names": "Writes the name of every note (C D E…) under it.",
  "#metronome": "Metronome: a click on every beat, to help you keep time.",
  "#count-in": "Count in: one bar of clicks before the music starts, so you know how fast it goes.",
  "#loop": "🔁 Repeat: plays the music again and again, to practise a hard part. Choose which bars in ⋯ More; tap a note to repeat from there.",
  "#loop-range": "The bars that 🔁 Repeat plays again and again (bar 1 is the first).",
  "#practice": "🎯 Practice playing the notes on the piano: note by note, or along with the music.",
  "#practice-wait": "The next key lights up on the piano, and the app waits until you play it. No hurry.",
  "#practice-along": "The music plays without your part: play it in time. Notes on time count for your score and stars.",
  '[data-hand="right"]': "Practise the top staff (usually the right hand).",
  '[data-hand="left"]': "Practise the bottom staff (usually the left hand).",
  '[data-hand="both"]': "Practise both staves together.",
  "#undo": "↶ Undo: takes back the last change (Ctrl+Z).",
  "#redo": "↷ Redo: puts back what you undid (Ctrl+Y).",
  "#clear": "Removes all notes from the staff (you can undo it).",
  "#more-menu summary": "More options: speed, metronome, the bars to repeat, clef, key, moving the notes, sharing, printing.",
  "[data-transpose]": "Moves every note higher or lower; the tune stays the same. ½ step is the very next piano key (black keys count too); an octave is 12 keys, to the same note higher or lower.",
  "#save-song": "Keeps these notes under a name, in this browser. You find them again at the top of the Songs tab.",
  "#open-my-songs": "Shows the pieces you saved (on the Songs tab): tap one to open it, or ✕ to delete it.",
  "#share-link": "Makes a link: whoever opens it sees these notes.",
  "#export-midi": "A MIDI file opens in most music programs (GarageBand, MuseScore…).",
  "#print": "Prints the staff, or saves it as a PDF.",
  "#midi-connect": "Play with a real piano keyboard plugged in by USB: what you play shows here and is written on the staff.",
  "#add-hand": "A second staff, in bass clef, for the left hand: both are played together.",
  '#write-hand [data-hand="0"]': "New notes go to the top staff: the right hand.",
  '#write-hand [data-hand="1"]': "New notes go to the bottom staff: the left hand.",
  "#write": "When this is on, every key you play is written on the staff.",
  // Cropping a picture (Image tab)
  "#crop-left": "⟲ Turns the picture a quarter turn to the left, so the music is the right way up.",
  "#crop-right": "⟳ Turns the picture a quarter turn to the right, so the music is the right way up.",
  "#crop-read": "Reads only the notes inside the frame. Drag its corners first to leave out titles, words and other staves.",
  "#crop-all": "Reads the whole picture, without cutting anything off.",
  "#piano-full": "⤢ Shows the piano full screen with big keys, easier to play on a phone (turn it sideways). What you play is still written.",
};

/**
 * Show the hints in `line` (an element) for the options inside `root`.
 * A hint stays until another one is shown, or for a while after the pointer leaves.
 */
export function setUpHints(root, line) {
  let timer;
  const show = (text) => {
    clearTimeout(timer);
    line.textContent = `💡 ${text}`;
    line.hidden = false;
  };
  const hideSoon = () => {
    clearTimeout(timer);
    timer = setTimeout(() => (line.hidden = true), 6000);
  };
  const hints = Object.entries(HINTS);
  const any = hints.map(([selector]) => selector).join(", ");
  const hintFor = (target) => {
    if (!target.closest) return null;
    // A checkbox's hint also belongs to the words next to it.
    const label = target.closest("label");
    // Most of what the pointer passes over has no hint: one check for all of them first.
    if (!target.closest(any) && !label?.querySelector(any)) return null;
    for (const [selector, text] of hints) {
      if (target.closest(selector) || label?.querySelector(selector)) return text;
    }
    return null;
  };
  // Pointing with a mouse shows the hint; a touch shows it on the tap itself.
  root.addEventListener("pointerover", (event) => {
    if (event.pointerType !== "mouse") return;
    const text = hintFor(event.target);
    if (text) show(text);
  });
  root.addEventListener("pointerout", (event) => {
    if (event.pointerType === "mouse" && hintFor(event.target)) hideSoon();
  });
  root.addEventListener("click", (event) => {
    const text = hintFor(event.target);
    if (text) {
      show(text);
      hideSoon();
    }
  });
  root.addEventListener("focusin", (event) => {
    if (!event.target.matches(":focus-visible")) return; // keyboard users only: a click shows it already
    const text = hintFor(event.target);
    if (text) show(text);
  });
}
