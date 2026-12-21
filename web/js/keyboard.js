// keyboard.js — the piano under the staff: playing it writes notes (and chords), the
// bar for new notes (length, dotted, rest), full screen, and a USB keyboard (Web MIDI).
import { spellInKey, spellMidi, toMidi } from "./music.js";
import { noteOn, noteOff } from "./audio.js";
import { createPiano, setUpFullScreen } from "./piano.js";
import { connectMidi, midiInputPossible, midiWasConnected } from "./midi-input.js";
import { $, state, activePart, selectedEvent, newLength } from "./app.js";
import { render, remember, keepNoteInView } from "./sheet.js";
import { practising, practiceKey } from "./practice.js";
import { quiz } from "./tabs.js";

export let piano = null; // made by setUpKeyboard()

// The event written last, for chords: { event, part, index }.
let lastWrite = null;
let lastWriteTime = 0;
let midiKeyDown = false; // this key comes from a MIDI keyboard
const heldKeys = new Set(); // keys of that chord still held down: more keys pressed now join it

/** The song changed some other way: the next key starts a new note, not a chord with the last. */
export function forgetLastWrite() {
  lastWrite = null;
  heldKeys.clear();
}

/** Remember what was just written (a chord may join it), draw it, and keep it in view. */
function written(event, part, index, midi, now) {
  lastWrite = { event, part, index };
  lastWriteTime = now;
  heldKeys.add(midi);
  render();
  keepNoteInView(part, index);
}

/** The chord that a key pressed now joins, if any: the last note written, while its key is held. */
function chordToJoin(fromMidi, now) {
  if (!lastWrite || heldKeys.size === 0) return null;
  // On a real piano the next key often goes down just before the last comes up (legato),
  // so there only keys struck together (within a moment) make a chord.
  if (fromMidi && now - lastWriteTime >= 50) return null;
  const { event, part, index } = lastWrite;
  return state.song.parts[part]?.events[index] === event && event.notes.length ? event : null;
}

function onPress(midi) {
  const fromMidi = midiKeyDown;
  midiKeyDown = false;
  // Spelled the way the song's key writes it (F♯ in G major), or else the chosen scale.
  const note = state.song.key ? spellInKey(midi, state.song.key) : spellMidi(midi, state.scaleNotes);
  delete note.duration; // the length belongs to the event, not the note
  noteOn(midi, note); // sounds while the key is held, like a real piano
  if (practising()) return practiceKey(midi);
  if (!$('[data-panel="quiz"]').hidden) return quiz.answerKey(midi); // the quiz is open: an answer
  // Keys pressed while another written key is still held down join it: a chord.
  const now = performance.now();
  const chord = chordToJoin(fromMidi, now);
  if (chord && !chord.notes.some((n) => toMidi(n) === midi)) {
    chord.notes.push(note);
    heldKeys.add(midi);
    render();
    return keepNoteInView(lastWrite.part, lastWrite.index);
  }
  const event = selectedEvent();
  if (event) {
    // Replace the selected note, then select the next one: handy for fixing a picture's notes.
    remember();
    event.notes = [note];
    const { part, index } = state.selected;
    state.selected = index + 1 < state.song.parts[part].events.length ? { part, index: index + 1 } : null;
    written(event, part, index, midi, now);
  } else if ($("#write").checked) {
    remember();
    const added = { notes: [note], duration: newLength() };
    const events = activePart().events;
    events.push(added);
    written(added, state.song.parts.indexOf(activePart()), events.length - 1, midi, now);
  }
}

// A real keyboard plugged in by USB plays the on-screen one.
async function useMidiKeyboard(quiet = false) {
  const showCount = (n) =>
    ($("#midi-status").textContent = n ? `✓ ${n === 1 ? "A keyboard is" : `${n} keyboards are`} connected` : "Plug in a keyboard by USB.");
  try {
    showCount(await connectMidi({ onDown: (m) => ((midiKeyDown = true), piano.down(m)), onUp: (m) => piano.up(m), onChange: showCount }));
  } catch {
    if (!quiet) $("#midi-status").textContent = "The browser did not allow it.";
  }
}

export function setUpKeyboard() {
  piano = createPiano($("#piano"), {
    from: 48, // C3
    to: 84, // C6
    onPress,
    onRelease: (midi) => {
      noteOff(midi);
      heldKeys.delete(midi);
    },
  });
  if (midiInputPossible()) {
    $("#midi-connect").hidden = false;
    $("#midi-connect").addEventListener("click", () => useMidiKeyboard());
    if (midiWasConnected()) useMidiKeyboard(true);
  }
  // ⤢ The piano full screen, with big keys: easier to play on a phone.
  setUpFullScreen($(".piano-card"), $("#piano-full"));
  $("#piano").addEventListener("octavechange", (e) => {
    $("#octave").textContent = `C${e.detail}`;
  });

  // New notes: their length, dotted or not, and rests.
  for (const button of document.querySelectorAll("#duration button")) {
    button.addEventListener("click", () => {
      state.duration = button.dataset.value;
      for (const b of document.querySelectorAll("#duration button")) b.classList.toggle("selected", b === button);
    });
  }
  $("#dot").addEventListener("click", () => {
    state.dotted = !state.dotted;
    $("#dot").setAttribute("aria-pressed", state.dotted);
  });
  $("#rest").addEventListener("click", () => {
    remember();
    const part = activePart();
    part.events.push({ notes: [], duration: newLength() });
    render();
    keepNoteInView(state.song.parts.indexOf(part), part.events.length - 1);
  });
}
