// sw.js — the service worker: lets the app open without internet (offline mode).
//
// Strategy "network first": when online you always get the newest files (handy while
// you edit the code); when offline the last saved copy is used.
// The release workflow replaces "dev" with the version number.
const VERSION = "dev";
const CACHE = `notescale-${VERSION}`;

const FILES = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "css/style.css",
  "js/main.js",
  "js/music.js",
  "js/audio.js",
  "js/staff.js",
  "js/piano.js",
  "js/omr.js",
  "js/image.js",
  "js/midi.js",
  "js/share.js",
  "js/omr-worker.js",
  "js/song.js",
  "js/songs.js",
  "js/version.js",
  "vendor/tone.js",
  "vendor/vexflow.js",
  "icons/icon.svg",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "samples/sample.png",
  "samples/piano.png",
  // The piano recordings (A, C, D♯, F♯ in each octave), see js/audio.js
  ...["A1", "C2", "Ds2", "Fs2", "A2", "C3", "Ds3", "Fs3", "A3", "C4", "Ds4", "Fs4",
    "A4", "C5", "Ds5", "Fs5", "A5", "C6", "Ds6", "Fs6", "A6", "C7"].map((n) => `sounds/piano/${n}.mp3`),
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  // Delete caches of older versions.
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response.ok && new URL(event.request.url).origin === location.origin) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request, { ignoreSearch: true }))
  );
});
