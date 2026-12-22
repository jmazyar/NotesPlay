# <img src="web/icons/icon-192.png" width="36" height="36" alt="" align="top"> Play Notes

Play Notes reads the notes in a photo or picture of sheet music and plays them, and writes what you play on the piano onto a music staff. It also shows and plays scales and modes in every key. It runs in the browser on phones, tablets and computers, can be installed like an app, and works offline. It is created by Javad Mazyar and built with plain JavaScript, [VexFlow](https://www.vexflow.com/) and [Tone.js](https://tonejs.github.io/).

[![Latest release](https://img.shields.io/github/v/release/jmazyar/Play-Notes?label=latest%20release&logo=github&sort=semver)](https://github.com/jmazyar/Play-Notes/releases/latest)
[![Built with JavaScript](https://img.shields.io/badge/built%20with-JavaScript-F7DF1E?logo=javascript&logoColor=black)](https://developer.mozilla.org/docs/Web/JavaScript)
[![Installable web app](https://img.shields.io/badge/installable-PWA-5A0FC8?logo=pwa&logoColor=white)](https://web.dev/explore/progressive-web-apps)
[![Notation by VexFlow](https://img.shields.io/badge/notation-VexFlow-2563EB)](https://www.vexflow.com/)
[![Sound by Tone.js](https://img.shields.io/badge/sound-Tone.js-F734D7)](https://tonejs.github.io/)
[![MIT License](https://img.shields.io/github/license/jmazyar/Play-Notes?color=green)](LICENSE)
[![Visitors](https://hits.sh/github.com/jmazyar/Play-Notes.svg?label=visitors&color=2563eb)](https://hits.sh/github.com/jmazyar/Play-Notes/)

<p align="center">
  <a href="https://jmazyar.github.io/Play-Notes/"><img alt="Open in your browser" src="https://img.shields.io/badge/Open%20in%20your%20browser-2563EB?style=for-the-badge&logo=googlechrome&logoColor=white"></a>
  <a href="https://github.com/jmazyar/Play-Notes/releases/latest/download/Play-Notes-web.zip"><img alt="Download for offline use" src="https://img.shields.io/badge/Offline%20copy%20(ZIP)-1E3A8A?style=for-the-badge&logo=github&logoColor=white"></a>
</p>

<p align="center">
  <img src="dev/screenshots/desktop.png" height="360" alt="The D major scale on the staff, with its notes marked on the piano">
  <img src="dev/screenshots/phone.png" height="360" alt="The A minor pentatonic scale on a phone">
</p>

<details>
<summary>More screenshots</summary>

<p align="center">
  <img src="dev/screenshots/songs.png" width="720" alt="Canon in D on two staves, with the list of sample songs">
  <img src="dev/screenshots/image.png" width="720" alt="Notes read from a picture of sheet music, marked in blue">
</p>

</details>

## Contents

- [Install](#install)
- [Keyboard: from playing to notes](#keyboard-from-playing-to-notes)
- [Changing notes](#changing-notes)
- [Two hands](#two-hands)
- [The ⋯ More menu](#the--more-menu)
- [Bars, metronome, repeat and practice](#bars-metronome-repeat-and-practice)
- [Sharing and saving](#sharing-and-saving)
- [Colours and first steps](#colours-and-first-steps)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Songs](#songs)
- [Scales](#scales)
- [Image: from notes to playing](#image-from-notes-to-playing)
- [Listen: from sound to notes](#listen-from-sound-to-notes)
- [Settings](#settings)
- [How it works](#how-it-works)
- [License](#license)

## Install

Open [jmazyar.github.io/Play-Notes](https://jmazyar.github.io/Play-Notes/). Nothing else is needed. To keep it like an app, with its own icon and offline use:

- **Android (Chrome):** menu **⋮ → Install app** or **Add to Home screen**.
- **iPhone and iPad (Safari):** **Share → Add to Home Screen**.
- **Windows, macOS, Linux (Chrome or Edge):** the **Install app** button at the top of the page, or the install icon in the address bar.

After the first visit the app also opens without internet. To use it without GitHub Pages, download the [offline copy](https://github.com/jmazyar/Play-Notes/releases/latest/download/Play-Notes-web.zip), unzip it and serve the folder with any static web server, such as `python3 -m http.server`. A browser does not run the app's modules from a page opened as a plain file.

## Keyboard: from playing to notes

- Click or tap the piano keys. Each note sounds and is written on the staff. The piano sits right under the staff, so you see both while you play.
- The keys behave like a real piano: a note rings as long as you hold its key down and fades when you let go. Slide across the keys with the mouse button held down to play each one in turn (a glissando). Several fingers can hold a chord on a touch screen.
- **Chords:** hold a key and press the others while it is down; they are written as one chord. On a USB keyboard, keys struck together make a chord.
- Or write by tapping the staff: tap an empty spot and a note is added at that height (a faint note head shows which one before you tap). Tap between two notes to put it there.
- On a computer keyboard, the middle row plays the white keys and the row above it the black keys, like a piano: <kbd>A</kbd> = C, <kbd>W</kbd> = C♯, <kbd>S</kbd> = D, <kbd>E</kbd> = D♯, <kbd>D</kbd> = E, <kbd>F</kbd> = F, and so on up to <kbd>K</kbd> = C one octave up. <kbd>X</kbd> and <kbd>C</kbd> move one octave up or down. Holding a letter holds the note, like a key. (On a German keyboard, <kbd>Z</kbd> works where <kbd>Y</kbd> is on an English one.)
- **New notes**, right under the staff, sets whether the next notes are whole, half, quarter, eighth or sixteenth notes, whether you play them on the piano or tap them on the staff. **• Dotted** makes them dotted notes (see below). **Rest** adds a silence of that length.
- Eighth and sixteenth notes within one beat are joined by beams, as in printed music.
- Untick **✏️ Write notes to the staff** (above the piano) to just play.
- The staff keeps the same height, as tall as the window allows with the piano still in sight, so the piano below it stays in place: a long song scrolls inside the staff, and it scrolls along to each note you write.
- On a narrow screen the piano scrolls sideways by itself: to the notes of a song you open, to the keys <kbd>X</kbd> / <kbd>C</kbd> move to, and to keys played on a MIDI keyboard.
- **⤢ Full screen** (above the piano) fills the screen with big keys, easier to play on a phone turned sideways. What you play is still written on the staff; **✕ Close**, <kbd>Esc</kbd> or Back returns.
- Black keys are named to fit the song's key, or else the scale chosen on the **Scales** tab: in F major the key between A and B is B♭, in C major it is A♯.
- **▶ Play** plays the staff and colours each note as it sounds. To start in the middle, tap a note first: the button becomes **▶ Play from here** and starts at that note. **■ Stop** stops.
- **🔁 Repeat** plays the music again and again until **■ Stop** (see below).
- **Speed** (in **⋯ More**) plays at ½×, ¾×, 1×, 1¼× or 1½× the song's own speed: learn a piece slowly, then speed up. While it is not 1×, the Play button shows it (**▶ Play · ½×**).
- Not sure what a button means? Point at it, or tap it: a 💡 bubble next to it explains it in a sentence ("Quarter note: 1 beat — the steady beat you tap your foot to"). On a phone it fades by itself after a few seconds.
- **🗑️ Clear** empties the staff. **↶ Undo** and **↷ Redo** (<kbd>Ctrl</kbd>+<kbd>Z</kbd>, <kbd>Ctrl</kbd>+<kbd>Y</kbd>) take back any change: a note, an edit, Clear, a song or a picture loaded onto the staff.
- The staff and tempo are kept in the browser, so your notes are still there when you come back.
- Under the staff, **These notes fit** names the scales that contain every note on the staff, most likely first.
- A long piece scrolls inside the staff, and follows the note that is playing.

### Dotted notes

A dot after a note makes it one and a half times as long:

| Note | Beats | Dotted | Beats |
| --- | --- | --- | --- |
| Whole | 4 | Dotted whole | 6 |
| Half | 2 | Dotted half | 3 |
| Quarter | 1 | Dotted quarter | 1½ |
| Eighth | ½ | Dotted eighth | ¾ |
| Sixteenth | ¼ | Dotted sixteenth | ⅜ |

A dotted quarter followed by an eighth is the "long–short" rhythm of "Jin-gle **bells**, jin-gle **all** the way". A dotted eighth followed by a sixteenth is the bounce of "**Hap**-py **birth**-day".

## Changing notes

Tap or click a note on the staff to select it (it turns orange). The orange bar takes the place of the note lengths under the staff, at the same height, so the piano does not move:

- **▲ ▼** move it one step up or down the staff, **♯ ♭ ♮** change its accidental, **1 ½ ¼ ⅛ 1/16** its length, **• Dot** adds or removes the dot;
- on its second row, **⇢ Select more**, **📋 Copy**, **🗑️ Delete** removes it and **✓ Done** ends editing; **Rest** (first row) turns it into a silence;
- a piano key replaces it with the key's note and selects the next note, handy for fixing notes read from a picture.

**Drag** a note up or down to move it by lines and spaces. With a mouse any note can be dragged; on a touch screen, tap it first, then drag it (so a finger elsewhere still scrolls the staff).

**Several notes at once:** <kbd>Shift</kbd>-click another note, or tap **⇢ Select more**, and every change applies to all selected notes. **📋 Copy** copies them; **📋 Paste** (under the note lengths) puts them after the selected note, or at the end.

On a computer keyboard: <kbd>↑</kbd> <kbd>↓</kbd> move the note, <kbd>←</kbd> <kbd>→</kbd> select the previous or next one, <kbd>Shift</kbd>+<kbd>→</kbd> selects one more, <kbd>.</kbd> adds or removes the dot, <kbd>Delete</kbd> removes it and <kbd>Esc</kbd> ends editing. <kbd>Ctrl</kbd>+<kbd>C</kbd>, <kbd>X</kbd>, <kbd>V</kbd> copy, cut and paste.

## Two hands

**⋯ More → 🎹 Add a left hand** adds a bass staff under the first one, joined by a brace, for music played with both hands. **Right hand · Left hand**, next to the note lengths, chooses where the piano writes; tapping a staff writes on that staff. **✕ Remove the left hand** takes it away again.

## The ⋯ More menu

Everything a beginner does not need at first is in **⋯ More**:

- **Playing:** the **Speed**, the **Song tempo** in beats (quarter notes) a minute, **Metronome**, **Count in**, and which bars **🔁 Repeat** plays (below).
- **Staff:** **Note names**, **Clef** (treble or bass), **Time** and **Key**. The key's sharps or flats are written once at the start of each line instead of before every note; a note that leaves the key gets its ♯, ♭ or ♮, which lasts to the end of the bar. Tapping the staff and playing the piano write notes in the key (an F in G major is an F♯).
- **Move all notes** up or down half a step or an octave (transposing): the tune stays the same, higher or lower, and the key moves along.
- **Share & save** and **Print** (see below).

A note longer than what is left of its bar is drawn as two notes joined by a tie, as in printed music.

## Bars, metronome, repeat and practice

- **Time** sets the time signature: 2/4, 3/4, 4/4 or 6/8. The notes are grouped into bars with a bar line after each, and the number of the bar starts each line of music. 3/4 means three quarter notes in every bar, 6/8 six eighth notes, counted as two beats.
- Songs that begin before the first full bar (a *pickup*, like the "Hap-py" before "**birth**-day") are drawn and counted that way.
- **Metronome** clicks on every beat while playing, louder on the first beat of each bar. **Count in** clicks one bar before the music starts, and shows the count, 1 2 3 4, big over the staff, so you can come in on time.
- **🔁 Repeat** plays again and again until **■ Stop**. In **⋯ More**, choose the bars to repeat, such as "bars 3 to 4" for a hard spot, and lower the speed to practise it slowly. With a note selected, it repeats from that note. Switching Repeat off while it plays lets the music play to the end.
- **🎯 Practice** offers two ways to practise, for the **right hand**, the **left hand** or **both** when there are two staves (within the repeated bars when Repeat is on):
  - **⏳ Wait for me** lights up the next note on the staff and its key on the piano, and goes on only when you play that key. A wrong key flashes red. No hurry.
  - **🎵 Play along** plays the music without your part, after a bar of count-in; you play your part in time. Notes played less than a quarter second early or late count. At the end you get a score and up to three stars ⭐⭐⭐; the best score of each song shows on its card in the Songs tab. Try ½× speed first.

## Sharing and saving

**⋯ More** offers:

- **Copy a link to these notes**: anyone who opens the link sees the same notes, tempo and time signature. The notes are inside the link itself; nothing is uploaded. On phones the phone's own share sheet opens.
- **Save as MIDI file**: opens in music programs such as MuseScore or GarageBand, with one track per hand.
- **💾 Save to My songs**: keeps the notes under a name in this browser. **My songs** appear at the top of the Songs tab; ✕ deletes one.
- **Save as picture (PNG)**: the staff as an image.
- **Print**: the staff alone on paper, or as a PDF with the browser's "Save as PDF".

## Colours and first steps

- **⋯ More → Colour notes** gives every note its own colour, the same on the staff and on the piano's labels (C red, D orange, E yellow, F green, G teal, A indigo, B pink), so beginners find the key quickly.
- The first visit starts with three big choices: **Play a song**, **Write notes** or **Read a photo**.

## Keyboard shortcuts

| Key | Does |
| --- | --- |
| <kbd>A</kbd> <kbd>W</kbd> <kbd>S</kbd> … <kbd>K</kbd> | Play the piano (hold for a long note) |
| <kbd>X</kbd> / <kbd>C</kbd> | Octave up / down |
| <kbd>1</kbd> … <kbd>5</kbd> | Whole, half, quarter, eighth, sixteenth (the selected note's length, or the next notes') |
| <kbd>.</kbd> | Dotted on or off |
| <kbd>R</kbd> | Add a rest (or turn the selected note into one) |
| <kbd>Space</kbd> | Play / stop |
| <kbd>Ctrl</kbd>+<kbd>Z</kbd> / <kbd>Ctrl</kbd>+<kbd>Y</kbd> | Undo / redo |
| <kbd>↑</kbd> <kbd>↓</kbd> <kbd>←</kbd> <kbd>→</kbd>, <kbd>Delete</kbd>, <kbd>Esc</kbd> | Change the selected note (see above) |

## Songs

The **Songs** tab has short pieces to start with. Pick one: its notes appear on the staff, the tempo is set, and it plays. Then change notes, slow it down, or play along on the piano.

| Song | By | Level |
| --- | --- | --- |
| Twinkle, Twinkle, Little Star | Traditional | ★ Beginner |
| Mary Had a Little Lamb | Traditional | ★ Beginner |
| Frère Jacques | Traditional | ★ Beginner |
| When the Saints Go Marching In | Traditional | ★ Beginner |
| Hot Cross Buns (two hands) | Traditional | ★ Beginner |
| Row, Row, Row Your Boat | Traditional | ★ Beginner |
| London Bridge Is Falling Down | Traditional | ★ Beginner |
| Old MacDonald Had a Farm | Traditional | ★ Beginner |
| Au Clair de la Lune | Traditional | ★ Beginner |
| Yankee Doodle | Traditional | ★ Beginner |
| Ode to Joy (two hands) | Ludwig van Beethoven | ★★ Easy |
| Amazing Grace (opening) | Traditional | ★★ Easy |
| Jingle Bells (chorus) | James Lord Pierpont | ★★ Easy |
| Happy Birthday to You | Mildred J. Hill | ★★ Easy |
| Lullaby (Wiegenlied) | Johannes Brahms | ★★ Easy |
| Silent Night | Franz Xaver Gruber | ★★ Easy |
| Auld Lang Syne | Traditional | ★★ Easy |
| Oh! Susanna | Stephen Foster | ★★ Easy |
| Deck the Halls | Traditional | ★★ Easy |
| We Wish You a Merry Christmas | Traditional | ★★ Easy |
| Largo (Going Home) | Antonín Dvořák | ★★ Easy |
| The Blue Danube (waltz theme) | Johann Strauss II | ★★ Easy |
| Serenade for Strings, Waltz (opening) | Pyotr Ilyich Tchaikovsky | ★★ Easy |
| Minuet in G | Christian Petzold | ★★★ Intermediate |
| Greensleeves | Traditional | ★★★ Intermediate |
| Für Elise (opening) | Ludwig van Beethoven | ★★★ Intermediate |
| Canon in D (two hands) | Johann Pachelbel | ★★★ Intermediate |
| In the Hall of the Mountain King (opening) | Edvard Grieg | ★★★ Intermediate |
| Trumpet Concerto, Finale (theme) | Joseph Haydn | ★★★ Intermediate |
| Symphony No. 5 (opening) | Ludwig van Beethoven | ★★★ Intermediate |
| Eine kleine Nachtmusik (opening) | Wolfgang Amadeus Mozart | ★★★★ Advanced |
| Rondo alla Turca (opening) | Wolfgang Amadeus Mozart | ★★★★ Advanced |
| Prelude in C (opening, two hands) | Johann Sebastian Bach | ★★★★ Advanced |
| Gymnopédie No. 1 (opening, two hands) | Erik Satie | ★★★★ Advanced |

All of them are in the public domain, and written with their real rhythms, sixteenth notes included (Rondo alla Turca, the broken chords of the Prelude in C). To add a song, write its notes in [web/js/songs.js](web/js/songs.js); the format is explained at the top of the file.

## Scales

- Choose a **Root** (C, C♯, D, E♭, …) and a **Scale**: Major (Ionian), Natural Minor (Aeolian), Harmonic Minor, Melodic Minor, the modes Dorian, Phrygian, Lydian, Mixolydian and Locrian, Major and Minor Pentatonic, Blues and Chromatic.
- The piano marks the scale: the root in red, the other notes in blue.
- **Pattern** shows the steps between the notes: W = whole step (2 half steps), H = half step, 3H = three half steps. Major is W–W–H–W–W–W–H.
- **Write to staff** writes the scale from the root up to the root an octave higher, spelled correctly (F major has B♭, D major has F♯ and C♯). **▶ Play scale** plays it.

## Image: from notes to playing

1. **📷 Take photo** opens the camera on phones and tablets. **🖼️ Choose image** opens a picture file. You can also drop a picture on this part of the page, or paste a screenshot with <kbd>Ctrl</kbd>+<kbd>V</kbd>. Or try a sample picture, each showing something the reader understands:
   - **Melody**: the opening of *Ode to Joy*;
   - **Piano, two hands**: the same tune with a left hand, on two staves;
   - **With rests**: *When the Saints Go Marching In*, with rests and whole notes;
   - **Key of G, eighths**: Petzold's *Minuet in G*, with a key signature and beamed eighth notes;
   - **Bass clef**: *Twinkle, Twinkle, Little Star* in the bass clef;
   - **Dotted notes**: *Silent Night*, with dotted quarters and dotted halves;
   - **Key of F, flats**: *Ode to Joy* in F major, where every B is played B♭;
   - **Sharps and flats**: the opening of *Für Elise* in slow notes, a step lower (G minor), with sharps, flats and a natural sign;
   - **Chords**: three-note chords, C – F – G – C;
   - **Phone photo**: *Frère Jacques*, tilted, a little blurred and unevenly lit, like a real photo.
2. Your own picture is shown first with a blue frame. Drag its corners or edges (with the mouse or a finger) to keep only the notes you want, leaving out titles, words or other staves; drag the middle to move it. **⟲** and **⟳** turn the picture a quarter turn, for a photo taken sideways. Then press **✓ Read these notes**, or **Read all** for the whole picture. The samples are read at once.
3. The notes that were found are marked in blue on the picture (rests in a dashed box) and written on the staff. Press **▶ Play** to hear them.

The picture is read on your device and never uploaded. What is recognised:

- treble and bass clefs (or choose one under **Clef in image**), any number of staves;
- piano music: staves joined by a line at their left edge are played together and shown as a grand staff, one staff above the other;
- note heads on the staff and on ledger lines, single notes and chords;
- whole, half, quarter, eighth and sixteenth notes (with flags or beams), and dotted notes;
- whole, half, quarter, eighth and sixteenth rests, dotted too;
- sharps, flats and naturals before notes, and key signatures.

It works best with printed music that is sharp, straight and evenly lit, photographed from straight above, with the staff filling most of the width. A slightly tilted picture is straightened automatically. The recognition is simple, so check the result. Common mistakes:

- In blurry photos, sharps and flats, and the thin outline of whole notes, can be missed.
- Whole notes stacked tightly in a chord can lose a note.
- Ties, time signatures and lyrics are ignored.
- Handwritten music is not supported.

## Listen: from sound to notes

The **🎤 Listen** tab writes down a tune you sing, hum, whistle or play, one note at a time.

1. Press **🎤 Record** and allow the microphone the first time; sing or play, then press **■ Stop recording** (it stops by itself after a minute). Or **🎵 Choose a recording**: an MP3, WAV, M4A or OGG file of one melody.
2. The notes appear on the staff, in the key that needs the fewest sharps and flats, and the song tempo is set to the speed you sang at. Press **▶ Play** to hear them, and tap any note to fix it.

**Tempo** is guessed from the notes (most notes of a tune are quarters or eighths). If the lengths come out twice too long or too short, type the tempo you sang at, and choose the recording again.

The sound is analysed on your device and never uploaded. How: the pitch of every 12 ms is found with the YIN method (the shift at which the sound best matches itself), steady stretches of one pitch become notes, and their start times are fitted to sixteenths of a beat. It follows your reference tuning (Settings), so a singer tuned to 432 Hz is heard right. It works best close to the microphone in a quiet room, with a short break (a new syllable, like "da da") between notes that repeat. Chords, several instruments at once and songs with a band behind the voice are not written down.

## Settings

**⚙️ Settings**, above the piano next to **✏️ Write notes to the staff**, opens these:

- **Sound:** a recorded grand piano (the default), or a simple synthesizer that needs no download.
- **Reference A4 tuning:** the frequency of the A above middle C, 440 Hz by default. Every other note follows from it: f = A4 × 2^(n/12), where n is the number of half steps from A4.
- **🎹 Use a MIDI keyboard:** play the app from a real keyboard plugged in by USB (Chrome, Edge, Firefox; not Safari). It is connected again by itself next time.
- **↺ Reset settings:** puts the sound, tuning, note colours, the MIDI keyboard and the first-visit welcome back to how they were at first. The notes on the staff, My songs and scores stay.

The sound and tuning are kept in the browser for next time.

No sound on an iPhone or iPad? Turn off the silent switch on the side of the device. Newer iOS versions play anyway, older ones follow the switch.

## How it works

The whole app is in the [web](web/) folder. It is plain HTML, CSS and JavaScript modules, with no build step: edit a file and reload the page.

| File | What it does |
| --- | --- |
| [web/index.html](web/index.html) | The page: buttons, tabs, staff and piano |
| [web/css/style.css](web/css/style.css) | How it looks, for phones and larger screens |
| [web/js/main.js](web/js/main.js) | Starts the app: sets up each part of the page below, in order |
| [web/js/old-names.js](web/js/old-names.js) | Keeps what was saved under the app's old names, NoteScale Player and NotesPlay |
| [web/js/app.js](web/js/app.js) | What every part of the page shares: the state, toasts, small helpers |
| [web/js/sheet.js](web/js/sheet.js) | The staff: drawing it, putting a song on it, undo and redo, keeping it in the browser, the staff options |
| [web/js/editing.js](web/js/editing.js) | Selecting and changing notes: the edit bar, dragging, copy and paste, keyboard shortcuts |
| [web/js/playback.js](web/js/playback.js) | Play and Stop, 🔁 Repeat and its bars, the speed and the count-in |
| [web/js/practice.js](web/js/practice.js) | 🎯 Practice: Wait for me, and Play along with its score |
| [web/js/keyboard.js](web/js/keyboard.js) | Playing the piano writes notes and chords; note lengths and rests; USB keyboards |
| [web/js/tabs.js](web/js/tabs.js) | The tab bar, and the Scales tab |
| [web/js/songs-tab.js](web/js/songs-tab.js) | The Songs tab: sample songs, My songs and best scores |
| [web/js/image-tab.js](web/js/image-tab.js) | The Image tab: choosing, cropping and reading a picture |
| [web/js/listen-tab.js](web/js/listen-tab.js) | The Listen tab: a microphone recording or a sound file → notes |
| [web/js/listen.js](web/js/listen.js) | From sound to notes: pitch (YIN), notes, tempo, key and note lengths |
| [web/js/sharing.js](web/js/sharing.js) | Links that carry the notes (both ways), printing, MIDI and picture downloads |
| [web/js/settings.js](web/js/settings.js) | Sound and tuning, the install button, offline support |
| [web/js/music.js](web/js/music.js) | Music theory: notes, frequencies, scales, scale spelling and detection |
| [web/js/song.js](web/js/song.js) | The notes on the staff: parts, notes, chords and rests, bars, and when each one sounds |
| [web/js/midi.js](web/js/midi.js) | Saves the notes as a MIDI file |
| [web/js/share.js](web/js/share.js) | Links that carry the notes, and downloads |
| [web/js/songs.js](web/js/songs.js) | The sample songs of the Songs tab |
| [web/js/hints.js](web/js/hints.js) | The 💡 hint bubbles: what each button and option means |
| [web/js/midi-input.js](web/js/midi-input.js) | Playing from a USB keyboard (Web MIDI) |
| [web/js/audio.js](web/js/audio.js) | Sound, with Tone.js and recorded piano notes; the metronome and loops |
| [web/js/staff.js](web/js/staff.js) | Draws notes on the staff, with VexFlow |
| [web/js/piano.js](web/js/piano.js) | The on-screen piano and the computer keyboard |
| [web/js/omr.js](web/js/omr.js) | Optical music recognition: finds notes and rests in a picture |
| [web/js/image.js](web/js/image.js) | The picture-processing steps omr.js uses (black and white, straighten, resize, shapes) |
| [web/js/omr-worker.js](web/js/omr-worker.js) | Runs omr.js in the background, so the page does not freeze |
| [web/sw.js](web/sw.js), [web/manifest.webmanifest](web/manifest.webmanifest) | Make the site installable and usable offline (a PWA) |
| [web/vendor](web/vendor) | Copies of VexFlow and Tone.js, so the app also works offline |
| [web/sounds/piano](web/sounds/piano) | Piano recordings, one every three half steps; the notes in between are tuned from them |

The recognizer in [omr.js](web/js/omr.js) uses no machine learning, only a few image-processing steps that are explained in the file:

1. Straighten the picture, resize it so the staff lines are about 20 pixels apart, and turn it into black and white.
2. Find the staff lines: rows that are almost completely dark, in groups of five.
3. Fill the holes of hollow (half and whole) notes, then erase the staff lines.
4. Remove everything thin, such as stems, ledger lines, sharps and text, with a round brush. What stays is note heads.
5. The height of each note head on the staff gives its pitch. Hollow or filled, stem, flag and a dot after it give its length. A sharp, flat or natural just before it, or the key signature, changes it.
6. Symbols left over that have the shape of a rest become rests: a small bar hanging from a line (whole) or sitting on one (half), a zigzag (quarter), a slanted stroke with one or two dots (eighth, sixteenth).
7. Staves joined at their left edge become parts that play at the same time.

## License

Play Notes is free and open source under the [MIT License](LICENSE).

The piano sound is the [Salamander Grand Piano](https://archive.org/details/SalamanderGrandPianoV3) by Alexander Holm, under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) (see [web/sounds/piano/LICENSE.txt](web/sounds/piano/LICENSE.txt)).
