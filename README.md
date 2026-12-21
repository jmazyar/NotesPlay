# <img src="web/icons/icon-192.png" width="36" height="36" alt="" align="top"> NoteScale Player

NoteScale Player reads the notes in a photo or picture of sheet music and plays them, and writes what you play on the piano onto a music staff. It also shows and plays scales and modes in every key. It runs in the browser on phones, tablets and computers, can be installed like an app, and works offline. It is created by Javad Mazyar and built with plain JavaScript, [VexFlow](https://www.vexflow.com/) and [Tone.js](https://tonejs.github.io/).

[![Latest release](https://img.shields.io/github/v/release/jmazyar/NoteScale-Player?label=latest%20release&logo=github&sort=semver)](https://github.com/jmazyar/NoteScale-Player/releases/latest)
[![Built with JavaScript](https://img.shields.io/badge/built%20with-JavaScript-F7DF1E?logo=javascript&logoColor=black)](https://developer.mozilla.org/docs/Web/JavaScript)
[![Installable web app](https://img.shields.io/badge/installable-PWA-5A0FC8?logo=pwa&logoColor=white)](https://web.dev/explore/progressive-web-apps)
[![Notation by VexFlow](https://img.shields.io/badge/notation-VexFlow-2563EB)](https://www.vexflow.com/)
[![Sound by Tone.js](https://img.shields.io/badge/sound-Tone.js-F734D7)](https://tonejs.github.io/)

<p align="center">
  <a href="https://jmazyar.github.io/NoteScale-Player/"><img alt="Open in your browser" src="https://img.shields.io/badge/Open%20in%20your%20browser-2563EB?style=for-the-badge&logo=googlechrome&logoColor=white"></a>
  <a href="https://github.com/jmazyar/NoteScale-Player/releases/latest/download/NoteScale-Player-web.zip"><img alt="Download for offline use" src="https://img.shields.io/badge/Offline%20copy%20(ZIP)-1E3A8A?style=for-the-badge&logo=github&logoColor=white"></a>
</p>

<p align="center">
  <img src="docs/screenshots/desktop.png" height="360" alt="The D major scale on the staff, with its notes marked on the piano">
  <img src="docs/screenshots/phone.png" height="360" alt="The A minor pentatonic scale on a phone">
</p>

<details>
<summary>More screenshots</summary>

<p align="center">
  <img src="docs/screenshots/image.png" width="720" alt="Notes read from a picture of sheet music, marked in blue">
</p>

</details>

## Contents

- [Install](#install)
- [Keyboard: from playing to notes](#keyboard-from-playing-to-notes)
- [Scales](#scales)
- [Image: from notes to playing](#image-from-notes-to-playing)
- [Settings](#settings)
- [How it works](#how-it-works)
- [Developing](#developing)
- [Publishing a release](#publishing-a-release)
- [Credits](#credits)

## Install

Open [jmazyar.github.io/NoteScale-Player](https://jmazyar.github.io/NoteScale-Player/). Nothing else is needed. To keep it like an app, with its own icon and offline use:

- **Android (Chrome):** menu **⋮ → Install app** or **Add to Home screen**.
- **iPhone and iPad (Safari):** **Share → Add to Home Screen**.
- **Windows, macOS, Linux (Chrome or Edge):** the **Install app** button at the top of the page, or the install icon in the address bar.

After the first visit the app also opens without internet. To use it without GitHub Pages, download the [offline copy](https://github.com/jmazyar/NoteScale-Player/releases/latest/download/NoteScale-Player-web.zip), unzip it and serve the folder with any static web server, such as `python3 -m http.server`. A browser does not run the app's modules from a page opened as a plain file.

## Keyboard: from playing to notes

- Click or tap the piano keys. Each note sounds and is written on the staff.
- On a computer keyboard, the middle row plays the white keys and the row above it the black keys, like a piano: <kbd>A</kbd> = C, <kbd>W</kbd> = C♯, <kbd>S</kbd> = D, <kbd>E</kbd> = D♯, <kbd>D</kbd> = E, <kbd>F</kbd> = F, and so on up to <kbd>K</kbd> = C one octave up. <kbd>X</kbd> and <kbd>C</kbd> move one octave up or down. (On a German keyboard, <kbd>Z</kbd> works where <kbd>Y</kbd> is on an English one.)
- **Note length** sets whether the next notes are whole, half, quarter or eighth notes.
- Untick **Write notes to the staff** to just play.
- Black keys are named to fit the scale chosen on the **Scales** tab: in F major the key between A and B is B♭, in C major it is A♯.
- **▶ Play** plays the staff and colours each note as it sounds; **■ Stop**, **↶ Undo** and **Clear** do what they say. **Tempo** is in beats (quarter notes) per minute.
- Under the staff, **These notes fit** names the scales that contain every note on the staff, most likely first.

## Scales

- Choose a **Root** (C, C♯, D, E♭, …) and a **Scale**: Major (Ionian), Natural Minor (Aeolian), Harmonic Minor, Melodic Minor, the modes Dorian, Phrygian, Lydian, Mixolydian and Locrian, Major and Minor Pentatonic, Blues and Chromatic.
- The piano marks the scale: the root in red, the other notes in blue.
- **Pattern** shows the steps between the notes: W = whole step (2 half steps), H = half step, 3H = three half steps. Major is W–W–H–W–W–W–H.
- **Write to staff** writes the scale from the root up to the root an octave higher, spelled correctly (F major has B♭, D major has F♯ and C♯). **▶ Play scale** plays it.

## Image: from notes to playing

1. **📷 Take photo** opens the camera on phones and tablets. **🖼️ Choose image** opens a picture file. You can also drop a picture on this part of the page, or paste a screenshot with <kbd>Ctrl</kbd>+<kbd>V</kbd>. **Try a sample** reads the opening of *Ode to Joy*.
2. The notes that were found are marked in blue on the picture and written on the staff. Press **▶ Play** to hear them.

The picture is read on your device and never uploaded. What is recognised:

- treble and bass clefs (or choose one under **Clef in image**), any number of staves;
- note heads on the staff and on ledger lines, single notes and chords;
- whole, half, quarter and eighth notes (with flags or beams);
- sharps, flats and naturals before notes, and key signatures.

It works best with printed music that is sharp, straight and evenly lit, photographed from straight above, with the staff filling most of the width. A slightly tilted picture is straightened automatically. The recognition is simple, so check the result. Common mistakes:

- In blurry photos, sharps and flats, and the thin outline of whole notes, can be missed.
- Whole notes stacked tightly in a chord can lose a note.
- Rests, dots, ties, time signatures and lyrics are ignored, and sixteenth notes are read as eighth notes.
- Handwritten music is not supported.

## Settings

- **Reference A4 tuning:** the frequency of the A above middle C, 440 Hz by default. Every other note follows from it: f = A4 × 2^(n/12), where n is the number of half steps from A4.
- **Note names** under the staff can be switched off, and **Clef** shows the staff in treble or bass clef.

## How it works

The whole app is in the [web](web/) folder. It is plain HTML, CSS and JavaScript modules, with no build step: edit a file and reload the page.

| File | What it does |
| --- | --- |
| [web/index.html](web/index.html) | The page: buttons, tabs, staff and piano |
| [web/css/style.css](web/css/style.css) | How it looks, for phones and larger screens |
| [web/js/main.js](web/js/main.js) | Connects the page to the code below |
| [web/js/music.js](web/js/music.js) | Music theory: notes, frequencies, scales, scale spelling and detection |
| [web/js/audio.js](web/js/audio.js) | Sound, with Tone.js |
| [web/js/staff.js](web/js/staff.js) | Draws notes on the staff, with VexFlow |
| [web/js/piano.js](web/js/piano.js) | The on-screen piano and the computer keyboard |
| [web/js/omr.js](web/js/omr.js) | Optical music recognition: finds notes in a picture |
| [web/sw.js](web/sw.js), [web/manifest.webmanifest](web/manifest.webmanifest) | Make the site installable and usable offline (a PWA) |
| [web/vendor](web/vendor) | Copies of VexFlow and Tone.js, so the app also works offline |

The recognizer in [omr.js](web/js/omr.js) uses no machine learning, only a few image-processing steps that are explained in the file:

1. Straighten the picture, resize it so the staff lines are about 20 pixels apart, and turn it into black and white.
2. Find the staff lines: rows that are almost completely dark, in groups of five.
3. Fill the holes of hollow (half and whole) notes, then erase the staff lines.
4. Remove everything thin, such as stems, ledger lines, sharps and text, with a round brush. What stays is note heads.
5. The height of each note head on the staff gives its pitch. Hollow or filled, stem, and flag give its length. A sharp, flat or natural just before it, or the key signature, changes it.

## Developing

Any static web server can serve the app. With [Node.js](https://nodejs.org/) installed:

```sh
node dev/serve.mjs          # then open http://localhost:8000
```

Or, with Python: `cd web && python3 -m http.server`.

The tests open the app in Chromium, play the piano, write scales, read the sample picture, check that the app works offline, and draw scores with VexFlow to check that the recognizer reads them back correctly:

```sh
cd dev
npm install
npx playwright install chromium     # once; on Linux, add --with-deps
npm test                            # all tests
npm run screenshots                 # update the README screenshots in docs/screenshots
npm run assets                      # redraw the PNG icons and the sample picture
node tools/read-image.mjs my-music.png   # print the notes found in a PNG file
```

## Publishing a release

Releases are made by the **Build/Release** workflow, started by hand from the repository's **Actions** tab:

- **Tag:** the version, such as `v0.2.0`. Leave it empty for the next patch version (`v0.0.1` for the first release).
- **Publish release** runs the tests, writes the version into the app, creates a GitHub release with the offline ZIP, and deploys the app to GitHub Pages. **Build only** runs the tests and keeps the site files as a download of the workflow run.
- **Update README screenshots** takes new screenshots and commits them when the tests pass.

GitHub Pages needs to be switched on once, under **Settings → Pages → Build and deployment → Source: GitHub Actions**.

## Credits

- Music notation drawn with [VexFlow](https://github.com/vexflow/vexflow) (MIT License), and sound made with [Tone.js](https://github.com/Tonejs/Tone.js) (MIT License). Their license files are in [web/vendor](web/vendor).
- The sample melody is the *Ode to Joy* theme by Ludwig van Beethoven, which is in the public domain.
