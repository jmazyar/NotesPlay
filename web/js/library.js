// library.js — "My songs": pieces saved by name in this browser, and the best
// play-along score of every song. Nothing leaves the device.

const SONGS_KEY = "playnotes-my-songs";
const SCORES_KEY = "playnotes-scores";

const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false; // private browsing, or the storage is full
  }
};

/** The saved pieces, newest first: [{ id, title, saved, tempo, song }]. */
export const mySongs = () => read(SONGS_KEY, []).filter((s) => s?.id && s.song && typeof s.title === "string");

/**
 * Save a piece under a name. A piece with the same name is replaced, and keeps its id
 * (so its best score stays). Returns the id, or false when it could not be saved.
 */
export function saveMySong(title, song, tempo) {
  const same = (s) => s.title.toLowerCase() === title.toLowerCase();
  const songs = mySongs();
  const id = songs.find(same)?.id ?? `my-${Date.now().toString(36)}`;
  return write(SONGS_KEY, [{ id, title, saved: new Date().toISOString(), tempo, song }, ...songs.filter((s) => !same(s))]) && id;
}

/** Delete a saved piece, and its best score with it. */
export function deleteMySong(id) {
  write(SONGS_KEY, mySongs().filter((s) => s.id !== id));
  const scores = read(SCORES_KEY, {});
  if (id in scores) {
    delete scores[id];
    write(SCORES_KEY, scores);
  }
}

/** The best play-along score of a song (0–100), or null when it was never played along. */
export const bestScore = (songId) => read(SCORES_KEY, {})[songId] ?? null;

/** Remember a score; returns true when it is a new best. */
export function recordScore(songId, score) {
  const scores = read(SCORES_KEY, {});
  if (scores[songId] != null && scores[songId] >= score) return false;
  scores[songId] = score;
  write(SCORES_KEY, scores);
  return true;
}

/** 0 to 3 stars for a score. */
export const starsFor = (score) => (score >= 90 ? 3 : score >= 70 ? 2 : score >= 40 ? 1 : 0);
