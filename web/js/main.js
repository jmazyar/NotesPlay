// main.js — starts the app: sets up each part of the page, in order, then draws the staff.
//
// The parts (each sets up its own buttons in a setUp…() function, so nothing runs
// before every module is loaded, and they may use each other freely):
//   app.js       the shared state, `$`, toasts and small helpers
//   sheet.js     the staff: drawing, putting a song on it, undo/redo, saving, staff options
//   editing.js   selecting and changing notes, copy/paste, keyboard shortcuts
//   playback.js  Play, Stop, Repeat, speed        practice.js  🎯 Wait for me, Play along
//   keyboard.js  the piano writes notes; USB keyboards
//   tabs.js      the tab bar and Scales           songs-tab.js  the Songs tab and My songs
//   image-tab.js reading pictures                 sharing.js    links, print, downloads
//   listen-tab.js recordings → notes (listen.js)
//   settings.js  sound, tuning, install, offline
import "./old-names.js"; // first: saved data under the app's old name
import { emptySong } from "./song.js";
import { setUpHints } from "./hints.js";
import { $, state, closeOnClickOutside } from "./app.js";
import { setUpSheet, render, setSong, restoreSaved, showSongOnPiano } from "./sheet.js";
import { setUpEditing } from "./editing.js";
import { setUpPlayback } from "./playback.js";
import { setUpPractice } from "./practice.js";
import { setUpKeyboard } from "./keyboard.js";
import { setUpTabs, updateScale } from "./tabs.js";
import { setUpSongsTab } from "./songs-tab.js";
import { setUpImageTab } from "./image-tab.js";
import { setUpListenTab } from "./listen-tab.js";
import { setUpSharing, loadSharedNotes } from "./sharing.js";
import { setUpSettings } from "./settings.js";

setUpSheet();
setUpPlayback();
setUpPractice();
setUpSharing();
closeOnClickOutside($("#more-menu"));
setUpEditing(); // (its keys come before the piano's letters)
setUpKeyboard();
setUpTabs();
setUpSongsTab();
setUpImageTab();
setUpListenTab();
setUpSettings();

updateScale();
restoreSaved();
setUpHints($("main"), $("#tip")); // what each option means, for beginners
try {
  render();
} catch (error) {
  console.error("The saved notes could not be drawn; starting with an empty staff.", error);
  state.song = emptySong();
  render();
}
loadSharedNotes();
showSongOnPiano();
// The music font may still be loading on the first draw; draw again once it is ready.
document.fonts?.ready.then(render);
// A new width needs new rows of staves. Only the width: a phone's address bar showing or
// hiding while the page scrolls changes the height, and must not redraw the staff each time.
let resizeTimer;
let drawnWidth = window.innerWidth;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (window.innerWidth === drawnWidth) return;
    drawnWidth = window.innerWidth;
    render();
  }, 150); // once the resizing stops
});

// Handy for exploring in the browser console: try  nsp.state.song
window.nsp = { state, render, setSong };
