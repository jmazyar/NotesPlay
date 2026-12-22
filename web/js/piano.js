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
 *   onPress(midi): called when a key goes down
 *   onRelease(midi): called when it is let go (so the sound can fade, like a real piano)
 * Returns an object to light up keys and mark scale notes.
 */
export function createPiano(element, { from = 48, to = 84, onPress, onRelease }) {
  element.classList.add("piano");
  const keys = new Map();
  // Which key each pointer (mouse, finger, pen) holds down: pointer id → midi, or null.
  const pointers = new Map();
  const down = new Map(); // midi → how many fingers/keys hold it
  let range = null; // { from, to } of the keys there are now
  let scale = null; // the scale marked on the keys (marked again when the keys are made again)
  let hinted = null; // the keys shown as the next to play

  /** Make the keys from `low` to `high` (MIDI numbers), in place of the ones there are. */
  function build(low, high) {
    range = { from: low, to: high };
    element.innerHTML = "";
    keys.clear();
    let whiteKeys = 0;
    for (let midi = low; midi <= high; midi++) if (!BLACK.has(midi % 12)) whiteKeys++;
    element.style.setProperty("--white-keys", whiteKeys); // used by the CSS for key sizes
    for (let midi = low; midi <= high; midi++) {
      const key = makeKey(midi);
      if (down.has(midi)) key.classList.add("active"); // still held down
      element.appendChild(key);
      keys.set(midi, key);
    }
    if (scale) markScale(...scale);
    if (hinted) showHint(hinted, false);
  }

  function makeKey(midi) {
    const pc = midi % 12;
    const key = document.createElement("button");
    key.type = "button";
    key.className = BLACK.has(pc) ? "key black" : "key white";
    key.dataset.midi = midi;
    const octave = Math.floor(midi / 12) - 1;
    key.setAttribute("aria-label", `${NAMES[pc]}${octave}`);
    if (!BLACK.has(pc)) {
      key.innerHTML = `<span class="label">${NAMES[pc]}${pc === 0 ? octave : ""}</span>`;
      key.dataset.letter = NAMES[pc][0]; // for colouring the notes by letter
    }
    key.addEventListener("pointerdown", (event) => {
      if (event.button > 0) return; // only the main mouse button
      event.preventDefault();
      // Touch screens "capture" the finger on the first key; let go of that so sliding works.
      if (key.hasPointerCapture(event.pointerId)) key.releasePointerCapture(event.pointerId);
      pointerDown(event.pointerId, midi);
    });
    // Sliding over the keys with the button (or finger) down plays each one: a glissando.
    key.addEventListener("pointerenter", (event) => {
      if (pointers.has(event.pointerId)) pointerDown(event.pointerId, midi);
    });
    key.addEventListener("pointerleave", (event) => {
      if (pointers.get(event.pointerId) === midi) {
        release(midi);
        pointers.set(event.pointerId, null); // still down, but between keys
      }
    });
    return key;
  }

  function markScale(pitchClasses, rootPc) {
    scale = [pitchClasses, rootPc];
    for (const [midi, key] of keys) {
      const pc = midi % 12;
      key.classList.toggle("in-scale", pitchClasses.has(pc) && pc !== rootPc);
      key.classList.toggle("root", pc === rootPc);
    }
  }

  function showHint(midis, scroll = true) {
    hinted = midis?.length ? midis : null;
    for (const [midi, key] of keys) key.classList.toggle("hint", midis?.includes(midi) ?? false);
    if (scroll && hinted) reveal(hinted[0], false);
  }

  /**
   * Scroll the piano sideways (only the piano, never the page) so that key `midi` is
   * in sight: in the middle with `center`, else only when it is out of sight.
   */
  function reveal(midi, center = true) {
    const key = keys.get(midi);
    const box = element.parentElement;
    if (!key || !box || box.scrollWidth <= box.clientWidth) return;
    const left = key.offsetLeft, right = left + key.offsetWidth;
    if (!center && left >= box.scrollLeft && right <= box.scrollLeft + box.clientWidth) return;
    box.scrollTo({ left: (left + right) / 2 - box.clientWidth / 2, behavior: "smooth" });
  }

  build(from, to);

  function pointerDown(pointerId, midi) {
    const before = pointers.get(pointerId);
    if (before === midi) return;
    if (before != null) release(before);
    pointers.set(pointerId, midi);
    hold(midi);
  }
  function pointerUp(event) {
    if (!pointers.has(event.pointerId)) return;
    const midi = pointers.get(event.pointerId);
    pointers.delete(event.pointerId);
    if (midi != null) release(midi);
  }
  window.addEventListener("pointerup", pointerUp);
  window.addEventListener("pointercancel", pointerUp);

  /** A key goes down: it stays lit and sounding until release(midi). */
  function hold(midi) {
    down.set(midi, (down.get(midi) || 0) + 1);
    const key = keys.get(midi);
    if (key) {
      clearTimeout(key._timer);
      key.classList.add("active");
    }
    onPress?.(midi);
  }
  function release(midi) {
    const count = (down.get(midi) || 0) - 1;
    if (count > 0) return void down.set(midi, count);
    down.delete(midi);
    keys.get(midi)?.classList.remove("active");
    onRelease?.(midi);
  }

  function flash(midi, ms = 250) {
    const key = keys.get(midi);
    if (!key || down.has(midi)) return;
    key.classList.add("active");
    clearTimeout(key._timer);
    key._timer = setTimeout(() => key.classList.remove("active"), ms);
  }

  // Computer keyboard: A W S E D F T G Y H U J K … play from `baseOctave`.
  // Holding a letter holds the note; it fades when the letter is let go.
  let baseOctave = 4;
  const letters = new Map(); // letter → midi it started (the octave may change while held)
  window.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.target.closest?.("input, select, textarea")) return;
    const k = event.key.toLowerCase();
    if (event.repeat) {
      if (k in KEYMAP) event.preventDefault();
      return;
    }
    if (k === "x" || k === "c") {
      baseOctave = Math.max(2, Math.min(6, baseOctave + (k === "x" ? 1 : -1)));
      element.dispatchEvent(new CustomEvent("octavechange", { detail: baseOctave }));
      return;
    }
    if (k in KEYMAP && !letters.has(k)) {
      event.preventDefault();
      const midi = 12 * (baseOctave + 1) + KEYMAP[k];
      letters.set(k, midi);
      hold(midi);
    }
  });
  window.addEventListener("keyup", (event) => {
    const k = event.key.toLowerCase();
    if (!letters.has(k)) return;
    release(letters.get(k));
    letters.delete(k);
  });
  // Switching to another window would never send the key-up: let everything go.
  window.addEventListener("blur", () => {
    for (const midi of letters.values()) release(midi);
    letters.clear();
    for (const midi of pointers.values()) if (midi != null) release(midi);
    pointers.clear();
  });

  return {
    flash,
    /** A key goes down from elsewhere (a MIDI keyboard): lit and sounding until up(midi). */
    down: hold,
    up: release,
    get octave() {
      return baseOctave;
    },
    /** Show which key to play next (practice mode), or none with null. */
    showHint,
    /**
     * Have keys for every note from `low` to `high` (MIDI numbers): the piano grows by whole
     * octaves past its usual `from`–`to` when a song goes lower or higher, and shrinks back.
     */
    fit(low, high) {
      const wantFrom = Math.min(from, low == null ? from : low - (low % 12)); // down to a C
      const wantTo = Math.max(to, high == null ? to : high + ((12 - (high % 12)) % 12)); // up to a C
      if (wantFrom !== range.from || wantTo !== range.to) build(wantFrom, wantTo);
    },
    /** A short red flash: that was not the right key. */
    flashWrong(midi) {
      const key = keys.get(midi);
      if (!key) return;
      key.classList.add("wrong");
      setTimeout(() => key.classList.remove("wrong"), 400);
    },
    /** Mark the notes of a scale: rootPc in one colour, the others in another. */
    markScale,
    /** Scroll sideways so that the given key is in the middle (useful on narrow phone screens). */
    scrollTo(midi) {
      reveal(midi, true);
    },
    /** Scroll sideways only when the given key is out of sight (a key played on a MIDI keyboard). */
    reveal(midi) {
      reveal(midi, false);
    },
  };
}

/**
 * Make `button` show the piano `card` full screen, with big keys (handy on phones), and back.
 * Where the browser cannot (iPhone), the card just covers the page instead.
 * In full screen the phone turns sideways if it can, and Esc or Back closes it.
 */
export function setUpFullScreen(card, button) {
  let fallback = false; // covering the page ourselves, without the browser's full screen
  const label = button.innerHTML;
  const show = (on) => {
    card.classList.toggle("full", on);
    button.innerHTML = on ? "✕<span> Close</span>" : label;
    button.setAttribute("aria-label", on ? "Close full screen piano" : "Full screen piano");
    if (on) screen.orientation?.lock?.("landscape").catch(() => {});
    else {
      try {
        screen.orientation?.unlock?.(); // some browsers throw when it was never locked
      } catch {}
    }
  };
  async function open() {
    const request = card.requestFullscreen || card.webkitRequestFullscreen;
    try {
      if (!request) throw new Error("no full screen");
      await request.call(card);
      fallback = false;
    } catch {
      fallback = true;
      history.pushState({ pianoFull: true }, ""); // so Back closes it
    }
    show(true);
  }
  function close() {
    if (!card.classList.contains("full")) return;
    if (fallback) {
      fallback = false;
      if (history.state?.pianoFull) history.back();
    } else if (document.fullscreenElement || document.webkitFullscreenElement) {
      (document.exitFullscreen || document.webkitExitFullscreen).call(document)?.catch(() => {});
    }
    show(false);
  }
  button.addEventListener("click", () => (card.classList.contains("full") ? close() : open()));
  // The browser's own way out (Esc, Back, swipe) ends its full screen: tidy up.
  const left = () => {
    if (!fallback && !(document.fullscreenElement || document.webkitFullscreenElement)) close();
  };
  document.addEventListener("fullscreenchange", left);
  document.addEventListener("webkitfullscreenchange", left);
  window.addEventListener("popstate", () => fallback && close());
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && fallback) close();
  });
}
