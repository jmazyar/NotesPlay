// midi-input.js — play the app from a real keyboard plugged in by USB (Web MIDI).
// Chrome, Edge and Firefox on computers and Android can do this; Safari cannot.

const REMEMBER = "playnotes-midi-input";

export const midiInputPossible = () => typeof navigator !== "undefined" && "requestMIDIAccess" in navigator;

/**
 * Listen to every MIDI keyboard that is (or later gets) plugged in.
 * onDown(midi) when a key goes down, onUp(midi) when it comes up.
 * Resolves to how many keyboards are connected now; rejects when not allowed.
 */
export async function connectMidi({ onDown, onUp, onChange }) {
  const access = await navigator.requestMIDIAccess();
  const listen = (input) => {
    input.onmidimessage = ({ data: [status, note, velocity] }) => {
      const type = status & 0xf0;
      if (type === 0x90 && velocity > 0) onDown(note);
      else if (type === 0x80 || (type === 0x90 && velocity === 0)) onUp(note); // "note on" with no force is "note off"
    };
  };
  const count = () => [...access.inputs.values()].filter((i) => i.state === "connected").length;
  access.inputs.forEach(listen);
  access.onstatechange = (event) => {
    if (event.port.type === "input" && event.port.state === "connected") listen(event.port);
    onChange?.(count());
  };
  remember(true); // connect again by itself next time
  return count();
}

/** True when the keyboard was connected before, so it can be connected again without asking. */
export const midiWasConnected = () => remember() === "1";

/** Read (no argument) or set the "connected before" mark. Blocked storage (private browsing) must not break MIDI. */
function remember(set) {
  try {
    if (set) localStorage.setItem(REMEMBER, "1");
    else return localStorage.getItem(REMEMBER);
  } catch {
    return null;
  }
}
