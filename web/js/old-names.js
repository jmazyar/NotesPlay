// old-names.js — the app was called "NoteScale Player" before. Its saved staff, songs,
// scores and settings were kept under "notescale-…" names in the browser; copy them
// to the new "notesplay-…" names once, so nothing is lost. Runs before everything else.
try {
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const old = localStorage.key(i);
    if (!old?.startsWith("notescale-")) continue;
    const name = old.replace("notescale-", "notesplay-");
    if (localStorage.getItem(name) == null) localStorage.setItem(name, localStorage.getItem(old));
    localStorage.removeItem(old);
  }
} catch {
  // Storage blocked or full: the app works without it.
}
