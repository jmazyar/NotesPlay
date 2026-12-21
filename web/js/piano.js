// piano.js — an on-screen piano keyboard you can click, tap, or play with the computer keyboard.

const BLACK = new Set([1, 3, 6, 8, 10]); // pitch classes of black keys (C#, D#, F#, G#, A#)
const NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];

// Computer keyboard → semitones above the base C (like a piano: the home row is white keys).
const KEYMAP = {
  a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, z: 8, h: 9, u: 10, j: 11,
  k: 12, o: 13, l: 14, p: 15, ";": 16, "ö": 16,
};

/**
 * Build a piano inside `element`.
 *   from, to: MIDI numbers of the lowest and highest key (48 = C3, 84 = C6)
 *   onPress(midi): called when a key is pressed
 * Returns an object to light up keys and mark scale notes.
 */
export function createPiano(element, { from = 48, to = 84, onPress }) {
  element.innerHTML = "";
  element.classList.add("piano");
  let whiteKeys = 0;
  for (let midi = from; midi <= to; midi++) if (!BLACK.has(midi % 12)) whiteKeys++;
  element.style.setProperty("--white-keys", whiteKeys); // used by the CSS for black key size
  const keys = new Map();

  for (let midi = from; midi <= to; midi++) {
    const pc = midi % 12;
    const key = document.createElement("button");
    key.type = "button";
    key.className = BLACK.has(pc) ? "key black" : "key white";
    key.dataset.midi = midi;
    const octave = Math.floor(midi / 12) - 1;
    key.setAttribute("aria-label", `${NAMES[pc]}${octave}`);
    if (!BLACK.has(pc)) {
      key.innerHTML = `<span class="label">${NAMES[pc]}${pc === 0 ? octave : ""}</span>`;
    }
    key.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      press(midi);
    });
    element.appendChild(key);
    keys.set(midi, key);
  }

  function press(midi) {
    flash(midi);
    onPress?.(midi);
  }

  function flash(midi, ms = 250) {
    const key = keys.get(midi);
    if (!key) return;
    key.classList.add("active");
    clearTimeout(key._timer);
    key._timer = setTimeout(() => key.classList.remove("active"), ms);
  }

  // Computer keyboard: A W S E D F T G Y H U J K … play from `baseOctave`.
  let baseOctave = 4;
  window.addEventListener("keydown", (event) => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.target.closest("input, select, textarea")) return;
    const k = event.key.toLowerCase();
    if (k === "x" || k === "c") {
      baseOctave = Math.max(2, Math.min(6, baseOctave + (k === "x" ? 1 : -1)));
      element.dispatchEvent(new CustomEvent("octavechange", { detail: baseOctave }));
      return;
    }
    if (k in KEYMAP) {
      event.preventDefault();
      press(12 * (baseOctave + 1) + KEYMAP[k]);
    }
  });

  return {
    press,
    flash,
    get octave() {
      return baseOctave;
    },
    /** Mark the notes of a scale: rootPc in one colour, the others in another. */
    markScale(pitchClasses, rootPc) {
      for (const [midi, key] of keys) {
        const pc = midi % 12;
        key.classList.toggle("in-scale", pitchClasses.has(pc) && pc !== rootPc);
        key.classList.toggle("root", pc === rootPc);
      }
    },
    /** Scroll so that the given key is visible (useful on narrow phone screens). */
    scrollTo(midi) {
      keys.get(midi)?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
    },
  };
}
