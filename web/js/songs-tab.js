// songs-tab.js — the Songs tab: the sample songs, "My songs" saved in this browser,
// and the best play-along score on each card.
import { SONGS, songFromText } from "./songs.js";
import { mySongs, saveMySong, deleteMySong, bestScore, starsFor } from "./library.js";
import { $, state, showToast, noNotes, closeMoreMenu } from "./app.js";
import { setSong, validSong } from "./sheet.js";
import { playStaff } from "./playback.js";

const LEVEL_STARS = { Beginner: "★", Easy: "★★", Intermediate: "★★★", Advanced: "★★★★" };

/** A card for one sample song: click it to put the song on the staff and hear it. */
function songCard(song) {
  const button = document.createElement("button");
  button.className = "song";
  button.dataset.song = song.id;
  button.innerHTML = `
    <span class="song-icon" aria-hidden="true">${song.parts.length > 1 ? "🎹" : "🎵"}</span>
    <span class="song-text">
      <strong></strong>
      <small></small>
      <span class="badges"><span class="badge level-${song.level.toLowerCase()}"></span><span class="badge"></span><span class="badge score"></span></span>
    </span>`;
  button.querySelector("strong").textContent = song.title;
  button.querySelector("small").textContent = song.by;
  const [level, kind] = button.querySelectorAll(".badge");
  level.textContent = `${LEVEL_STARS[song.level]} ${song.level}`;
  kind.textContent = song.parts.length > 1 ? "Two hands" : "Melody";
  button.addEventListener("click", () => {
    for (const b of document.querySelectorAll(".song")) b.classList.toggle("selected", b === button);
    $("#tempo").value = song.tempo;
    setSong(songFromText(song), song.id);
    playStaff();
  });
  return button;
}

/** The stars of each song's best play-along, on its card. */
export function renderScores() {
  for (const card of document.querySelectorAll(".song[data-song]")) {
    const best = bestScore(card.dataset.song);
    const badge = card.querySelector(".score");
    if (!badge) continue;
    badge.hidden = best == null;
    if (best != null) badge.textContent = `${"★".repeat(starsFor(best)) || "☆"} ${best}%`;
  }
}

/** "My song 1", "My song 2", …: the first one no saved piece is called. */
function freeName(saved) {
  const taken = new Set(saved.map((s) => s.title.toLowerCase()));
  let n = 1;
  while (taken.has(`my song ${n}`)) n++;
  return `My song ${n}`;
}

/** The Songs tab, scrolled to My songs. */
function showMySongs() {
  $('[data-tab="songs"]').click();
  $("#my-songs").scrollIntoView({ behavior: "smooth", block: "start" });
}

// My songs: pieces saved by name in this browser.
function renderMySongs() {
  const songs = mySongs().filter((s) => validSong(s.song));
  $("#my-songs").hidden = songs.length === 0;
  $("#open-my-songs").hidden = songs.length === 0;
  $("#my-song-list").replaceChildren(
    ...songs.map((saved) => {
      const card = document.createElement("div");
      card.className = "song my-song";
      card.dataset.song = saved.id;
      card.innerHTML = `
        <button class="song-open">
          <span class="song-icon" aria-hidden="true">${saved.song.parts.length > 1 ? "🎹" : "✏️"}</span>
          <span class="song-text"><strong></strong><small></small><span class="badges"><span class="badge score" hidden></span></span></span>
        </button>
        <button class="song-delete" aria-label="Delete">✕</button>`;
      card.querySelector("strong").textContent = saved.title;
      card.querySelector("small").textContent = new Date(saved.saved).toLocaleDateString();
      card.querySelector(".song-open").addEventListener("click", () => {
        if (saved.tempo) $("#tempo").value = saved.tempo;
        setSong(structuredClone(saved.song), saved.id);
        showToast(`“${saved.title}” is on the staff.`);
      });
      card.querySelector(".song-delete").addEventListener("click", () => {
        if (!window.confirm(`Delete “${saved.title}” from My songs?`)) return;
        deleteMySong(saved.id);
        if (state.songId === saved.id) state.songId = null; // the notes stay on the staff, but are no saved piece any more
        renderMySongs();
      });
      return card;
    })
  );
  renderScores();
}

export function setUpSongsTab() {
  $("#song-list").append(...SONGS.map(songCard));
  $("#save-song").addEventListener("click", () => {
    closeMoreMenu();
    if (noNotes()) return;
    const saved = mySongs();
    const current = saved.find((s) => s.id === state.songId);
    const title = window.prompt("Name for this piece:", current?.title ?? freeName(saved))?.trim();
    if (!title) return;
    // Saving under the name of another piece replaces it: only when that is what you want.
    const other = saved.find((s) => s.title.toLowerCase() === title.toLowerCase() && s.id !== state.songId);
    if (other && !window.confirm(`“${other.title}” is already in My songs. Replace it with these notes?`)) return;
    const id = saveMySong(title, state.song, $("#tempo").value);
    if (!id) return showToast("It could not be saved: the browser's storage is full or off.");
    state.songId = id;
    renderMySongs();
    showToast(`Saved as “${title}” in My songs (Songs tab).`);
  });
  $("#open-my-songs").addEventListener("click", () => {
    closeMoreMenu();
    showMySongs();
  });
  renderMySongs();
}
