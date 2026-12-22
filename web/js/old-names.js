// old-names.js — the app was called "NoteScale Player", then "NotesPlay", before "Play Notes".
// Its saved staff, songs, scores and settings were kept under "notescale-…" and then
// "notesplay-…" names in the browser; copy them to the "playnotes-…" names once, so
// nothing is lost. Runs before everything else.
const OLD_PREFIXES = ["notesplay-", "notescale-"]; // newest first: it wins when both are there
try {
  for (const prefix of OLD_PREFIXES) {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const old = localStorage.key(i);
      if (!old?.startsWith(prefix)) continue;
      const name = `playnotes-${old.slice(prefix.length)}`;
      if (localStorage.getItem(name) == null) localStorage.setItem(name, localStorage.getItem(old));
      localStorage.removeItem(old);
    }
  }
} catch {
  // Storage blocked or full: the app works without it.
}
