// share.js — links that carry the notes, and files to download.
//
// A link keeps the whole song in the part after "#" (it is never sent to a server):
//   …/NoteScale-Player/#notes=eyJ0ZW1wbyI6MTAwLC…
// That is the song written as text (like songs.js), packed in base64.
import { songToText, songFromText } from "./songs.js";

/** A link that opens the app with this song on the staff. */
export function linkFor(song, tempo) {
  const url = new URL(location.href);
  url.hash = `notes=${pack(JSON.stringify({ tempo, ...songToText(song) }))}`;
  return url.href;
}

/** The song and tempo in a link's "#notes=…", or null when there is none. Throws when it is broken. */
export function songFromLink(hash) {
  const match = /^#notes=([\w-]+)$/.exec(hash);
  if (!match) return null;
  const data = JSON.parse(unpack(match[1]));
  return { song: songFromText(data), tempo: Number(data.tempo) || null };
}

/** Save `data` (a Blob, or bytes) as a file in the downloads. */
export function download(data, name, type = "application/octet-stream") {
  const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// base64 that is safe in a link: "-" and "_" instead of "+" and "/", no "=" at the end.
// (Bytes are turned into a string one by one: spreading a long song into one call can fail.)
const pack = (text) => {
  let binary = "";
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const unpack = (code) =>
  new TextDecoder().decode(Uint8Array.from(atob(code.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));
