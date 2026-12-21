// sharing.js — the notes leave the app and come back: a link that carries them (both
// ways), printing, and downloads as a MIDI file or a picture.
import { drawStaff } from "./staff.js";
import { songToMidi } from "./midi.js";
import { linkFor, songFromLink, download } from "./share.js";
import { $, state, bpm, showToast, noNotes, closeMoreMenu } from "./app.js";
import { setSong } from "./sheet.js";

async function shareLink() {
  const url = linkFor(state.song, bpm());
  try {
    if (navigator.share && navigator.maxTouchPoints > 0) {
      await navigator.share({ title: "NoteScale Player", url }); // the phone's own share sheet
    } else {
      await navigator.clipboard.writeText(url);
      showToast("Link copied. Anyone who opens it sees these notes.");
    }
  } catch (error) {
    if (error.name !== "AbortError") window.prompt("Copy this link:", url);
  }
}

function savePicture() {
  const canvas = document.createElement("canvas");
  drawStaff(canvas, state.song, { showNames: $("#names").checked, width: 1000 });
  canvas.toBlob((blob) => download(blob, "notes.png"));
}

/** Opened with a link that carries notes (see share.js): put them on the staff. */
export function loadSharedNotes() {
  try {
    const shared = songFromLink(location.hash);
    if (!shared) return;
    if (shared.tempo) $("#tempo").value = shared.tempo;
    setSong(shared.song); // what was on the staff before can still be brought back with Undo
    showToast("These notes came with the link.");
  } catch (error) {
    console.warn(error);
    showToast("The notes in this link could not be read.");
  }
  history.replaceState(null, "", location.pathname + location.search); // a reload keeps your own changes
}

export function setUpSharing() {
  // Each of these closes the menu, and needs notes on the staff.
  const actions = {
    "#print": () => window.print(), // the print style shows only the staff
    "#share-link": shareLink,
    "#export-midi": () => download(songToMidi(state.song, bpm()), "notes.mid", "audio/midi"),
    "#export-png": savePicture,
  };
  for (const [id, action] of Object.entries(actions)) {
    $(id).addEventListener("click", () => {
      closeMoreMenu();
      if (!noNotes()) action();
    });
  }
  window.addEventListener("hashchange", loadSharedNotes);
}
