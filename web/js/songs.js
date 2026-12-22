// songs.js — short pieces to load onto the staff, all in the public domain.
//
// Each part is written as text, one event per word:
//   "C4/q E4 G4/h"   a note, then its length after "/" (w h q 8 16); the length
//                    carries over to the next notes until it changes
//   "G4/q. A4/8"     a "." makes it a dotted note, one and a half times as long
//   "C4+E4+G4/h"     notes joined with + sound together (a chord)
//   "R/q"            a rest (silence)
// Sharps and flats are written on every note (F#4, Bb3), even when the key signature
// has them. time is the time signature ("3/4"); pickup the beats before the first full
// bar; key the key signature by its major key ("D": two sharps).
import { parseNote, toMidi, DURATIONS, KEYS } from "./music.js";
import { timeOf } from "./song.js";

export const SONGS = [
  {
    id: "twinkle",
    title: "Twinkle, Twinkle, Little Star",
    by: "Traditional",
    level: "Beginner",
    tempo: 100,
    time: "4/4",
    parts: [
      {
        clef: "treble",
        notes:
          "C4/q C4 G4 G4 A4 A4 G4/h F4/q F4 E4 E4 D4 D4 C4/h " +
          "G4/q G4 F4 F4 E4 E4 D4/h G4/q G4 F4 F4 E4 E4 D4/h " +
          "C4/q C4 G4 G4 A4 A4 G4/h F4/q F4 E4 E4 D4 D4 C4/h",
      },
    ],
  },
  {
    id: "mary",
    title: "Mary Had a Little Lamb",
    by: "Traditional",
    level: "Beginner",
    tempo: 110,
    time: "4/4",
    parts: [
      {
        clef: "treble",
        notes: "E4/q D4 C4 D4 E4 E4 E4/h D4/q D4 D4/h E4/q G4 G4/h E4/q D4 C4 D4 E4 E4 E4 E4 D4 D4 E4 D4 C4/w",
      },
    ],
  },
  {
    id: "frere-jacques",
    title: "Frère Jacques",
    by: "Traditional",
    level: "Beginner",
    tempo: 110,
    time: "4/4",
    parts: [
      {
        clef: "treble",
        notes:
          "C4/q D4 E4 C4 C4 D4 E4 C4 E4 F4 G4/h E4/q F4 G4/h " +
          "G4/8 A4 G4 F4 E4/q C4 G4/8 A4 G4 F4 E4/q C4 C4 G3 C4/h C4/q G3 C4/h",
      },
    ],
  },
  {
    id: "saints",
    title: "When the Saints Go Marching In",
    by: "Traditional",
    level: "Beginner",
    tempo: 140,
    time: "4/4",
    pickup: 3,
    parts: [
      {
        clef: "treble",
        notes: "C4/q E4 F4 G4/w R/q C4 E4 F4 G4/w R/q C4 E4 F4 G4/h E4 C4 E4 D4/w",
      },
    ],
  },
  {
    id: "hot-cross-buns",
    title: "Hot Cross Buns",
    by: "Traditional",
    level: "Beginner",
    tempo: 100,
    time: "4/4",
    parts: [
      {
        clef: "treble",
        notes:
          "E4/q D4 C4/h E4/q D4 C4/h C4/8 C4 C4 C4 D4 D4 D4 D4 E4/q D4 C4/h",
      },
      {
        clef: "bass",
        notes: "C3/w C3/w C3/h G2/h G2/h C3/h",
      },
    ],
  },
  {
    id: "row-your-boat",
    title: "Row, Row, Row Your Boat",
    by: "Traditional",
    level: "Beginner",
    tempo: 90,
    time: "6/8",
    parts: [
      {
        clef: "treble",
        notes:
          "C4/q. C4 C4/q D4/8 E4/q. E4/q D4/8 E4/q F4/8 G4/h. " +
          "C5/8 C5 C5 G4 G4 G4 E4 E4 E4 C4 C4 C4 G4/q F4/8 E4/q D4/8 C4/h.",
      },
    ],
  },
  {
    id: "london-bridge",
    title: "London Bridge Is Falling Down",
    by: "Traditional",
    level: "Beginner",
    tempo: 110,
    time: "4/4",
    parts: [
      {
        clef: "treble",
        notes:
          "G4/q. A4/8 G4/q F4 E4 F4 G4/h D4/q E4 F4/h E4/q F4 G4/h " +
          "G4/q. A4/8 G4/q F4 E4 F4 G4/h D4/h G4 E4/q C4/h.",
      },
    ],
  },
  {
    id: "old-macdonald",
    title: "Old MacDonald Had a Farm",
    by: "Traditional",
    level: "Beginner",
    tempo: 120,
    time: "4/4",
    parts: [
      {
        clef: "treble",
        notes:
          "C5/q C5 C5 G4 A4 A4 G4/h E5/q E5 D5 D5 C5/h. G4/q " +
          "C5 C5 C5 G4 A4 A4 G4/h E5/q E5 D5 D5 C5/w",
      },
    ],
  },
  {
    id: "au-clair-de-la-lune",
    title: "Au Clair de la Lune",
    by: "Traditional",
    level: "Beginner",
    tempo: 100,
    time: "4/4",
    parts: [
      {
        clef: "treble",
        notes:
          "C4/q C4 C4 D4 E4/h D4 C4/q E4 D4 D4 C4/w C4/q C4 C4 D4 E4/h D4 C4/q E4 D4 D4 C4/w D4/q " +
          "D4 D4 D4 A3/h A3 D4/q C4 B3 A3 G3/w C4/q C4 C4 D4 E4/h D4 C4/q E4 D4 D4 C4/w",
      },
    ],
  },
  {
    id: "yankee-doodle",
    title: "Yankee Doodle",
    by: "Traditional",
    level: "Beginner",
    tempo: 120,
    time: "4/4",
    parts: [
      {
        clef: "treble",
        notes:
          "C4/q C4 D4 E4 C4 E4 D4 G3 C4 C4 D4 E4 C4/h B3 C4/q C4 D4 E4 F4 E4 D4 C4 B3 G3 A3 B3 C4/h " +
          "C4",
      },
    ],
  },
  {
    id: "ode-to-joy",
    title: "Ode to Joy",
    by: "Ludwig van Beethoven",
    level: "Easy",
    tempo: 100,
    time: "4/4",
    parts: [
      {
        clef: "treble",
        notes:
          "E4/q E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4/q. D4/8 D4/h " +
          "E4/q E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4/q. C4/8 C4/h",
      },
      {
        clef: "bass",
        notes:
          "C3+E3+G3/h C3+E3+G3 B2+D3+G3 B2+D3+G3 A2+C3+E3 A2+C3+E3 G2 G2 " +
          "C3+E3+G3 C3+E3+G3 B2+D3+G3 B2+D3+G3 A2+C3+E3 F2+A2+C3 G2 C3+E3+G3",
      },
    ],
  },
  {
    id: "amazing-grace",
    title: "Amazing Grace (opening)",
    by: "Traditional",
    level: "Easy",
    tempo: 90,
    time: "3/4",
    key: "G",
    pickup: 1,
    parts: [
      {
        clef: "treble",
        notes: "D4/q G4/h B4/8 G4 B4/h A4/q G4/h E4/q D4/h D4/q G4/h B4/8 G4 B4/h A4/q D5/h.",
      },
    ],
  },
  {
    id: "jingle-bells",
    title: "Jingle Bells (chorus)",
    by: "James Lord Pierpont",
    level: "Easy",
    tempo: 130,
    time: "4/4",
    parts: [
      {
        clef: "treble",
        notes:
          "E4/q E4 E4/h E4/q E4 E4/h E4/q G4 C4/q. D4/8 E4/w " +
          "F4/q F4 F4/q. F4/8 F4/q E4 E4 E4/8 E4 E4/q D4 D4 E4 D4/h G4/h " +
          "E4/q E4 E4/h E4/q E4 E4/h E4/q G4 C4/q. D4/8 E4/w " +
          "F4/q F4 F4/q. F4/8 F4/q E4 E4 E4/8 E4 G4/q G4 F4 D4 C4/w",
      },
    ],
  },
  {
    id: "happy-birthday",
    title: "Happy Birthday to You",
    by: "Mildred J. Hill",
    level: "Easy",
    tempo: 100,
    time: "3/4",
    pickup: 1,
    parts: [
      {
        clef: "treble",
        notes:
          "G4/8. G4/16 A4/q G4 C5 B4/h G4/8. G4/16 A4/q G4 D5 C5/h " +
          "G4/8. G4/16 G5/q E5 C5 B4 A4/h F5/8. F5/16 E5/q C5 D5 C5/h",
      },
    ],
  },
  {
    id: "brahms-lullaby",
    title: "Lullaby (Wiegenlied)",
    by: "Johannes Brahms",
    level: "Easy",
    tempo: 80,
    time: "3/4",
    pickup: 1,
    parts: [
      {
        clef: "treble",
        notes:
          "E4/8 E4 G4/q. E4/8 E4/q G4/h E4/8 G4 C5/q B4/q. A4/8 A4/q G4 D4/8 E4 " +
          "F4/q D4 D4/8 E4 F4/h D4/8 F4 B4/8 A4 G4/q B4 C5/h",
      },
    ],
  },
  {
    id: "silent-night",
    title: "Silent Night",
    by: "Franz Xaver Gruber",
    level: "Easy",
    tempo: 80,
    time: "3/4",
    parts: [
      {
        clef: "treble",
        notes:
          "G4/q. A4/8 G4/q E4/h. G4/q. A4/8 G4/q E4/h. D5/h D5/q B4/h. C5/h C5/q G4/h. " +
          "A4/h A4/q C5/q. B4/8 A4/q G4/q. A4/8 G4/q E4/h. A4/h A4/q C5/q. B4/8 A4/q G4/q. A4/8 G4/q E4/h. " +
          "D5/h D5/q F5/q. D5/8 B4/q C5/h. E5/h. C5/q G4 E4 G4/q. F4/8 D4/q C4/h.",
      },
    ],
  },
  {
    id: "auld-lang-syne",
    title: "Auld Lang Syne",
    by: "Traditional",
    level: "Easy",
    tempo: 90,
    time: "4/4",
    pickup: 1,
    parts: [
      {
        clef: "treble",
        notes:
          "G4/q C5/q. C5/8 C5/q E5 D5/q. C5/8 D5/q E5/8 D5 C5/q. C5/8 E5/q G5 A5/h. A5/q " +
          "G5/q. E5/8 E5/q C5 D5/q. C5/8 D5/q E5/8 D5 C5/q. A4/8 A4/q G4 C5/h.",
      },
    ],
  },
  {
    id: "oh-susanna",
    title: "Oh! Susanna",
    by: "Stephen Foster",
    level: "Easy",
    tempo: 110,
    time: "4/4",
    pickup: 1,
    parts: [
      {
        clef: "treble",
        notes:
          "C4/8 D4 E4/q G4 G4/q. A4/8 G4/q E4 C4/q. D4/8 E4/q E4 D4 C4 D4/h. C4/8 D4 E4/q G4 G4/q. " +
          "A4/8 G4/q E4 C4/q. D4/8 E4/q E4 D4 D4 C4/h.",
      },
    ],
  },
  {
    id: "deck-the-halls",
    title: "Deck the Halls",
    by: "Traditional",
    level: "Easy",
    tempo: 110,
    time: "4/4",
    parts: [
      {
        clef: "treble",
        notes:
          "G4/q. F4/8 E4/q D4 C4 D4 E4 C4 D4/8 E4 F4 D4 E4/q. D4/8 C4/q B3 C4/h G4/q. F4/8 E4/q D4 " +
          "C4 D4 E4 C4 D4/8 E4 F4 D4 E4/q. D4/8 C4/q B3 C4/h D4/q. E4/8 F4/q D4 E4/q. F4/8 G4/q D4 " +
          "E4/8 F#4 G4/q A4/8 B4 C5/q B4 A4 G4/h G4/q. F4/8 E4/q D4 C4 D4 E4 C4 A4/8 A4 A4 A4 G4/q. " +
          "F4/8 E4/q D4 C4/h",
      },
    ],
  },
  {
    id: "we-wish-you",
    title: "We Wish You a Merry Christmas",
    by: "Traditional",
    level: "Easy",
    tempo: 110,
    time: "3/4",
    pickup: 1,
    parts: [
      {
        clef: "treble",
        notes:
          "G4/q C5 C5/8 D5 C5 B4 A4/q A4 A4 D5 D5/8 E5 D5 C5 B4/q G4 G4 E5 E5/8 F5 E5 D5 C5/q A4 " +
          "G4/8 G4 A4/q D5 B4 C5/h",
      },
    ],
  },
  {
    id: "largo-new-world",
    title: "Largo (Going Home)",
    by: "Antonín Dvořák",
    level: "Easy",
    tempo: 60,
    time: "4/4",
    parts: [
      {
        clef: "treble",
        notes:
          "E4/q. G4/8 G4/h E4/q. D4/8 C4/h D4/q. E4/8 G4/q. E4/8 D4/w E4/q. G4/8 G4/h E4/q. D4/8 " +
          "C4/h D4/q. E4/8 D4/q. C4/8 C4/w",
      },
    ],
  },
  {
    id: "blue-danube",
    title: "The Blue Danube (waltz theme)",
    by: "Johann Strauss II",
    level: "Easy",
    tempo: 150,
    time: "3/4",
    pickup: 1,
    key: "D",
    parts: [
      {
        clef: "treble",
        notes:
          "D4/q D4/q F#4 A4 A4/h A5/q A5/h F#5/q F#5/h D4/q D4/q F#4 A4 A4/h A5/q A5/h G5/q G5/h " +
          "C#4/q C#4/q E4 B4 B4/h B5/q B5/h G5/q G5/h C#4/q C#4/q E4 B4 B4/h B5/q B5/h F#5/q F#5/h " +
          "D4/q D4/q F#4 A4 D5/h D6/q D6/h A5/q A5/h D4/q D4/q F#4 A4 D5/h D6/q D6/h B5/q B5/h E4/q " +
          "E4/q G4 B4 B4/h. R/q G#4 A4 F#5/h. R/q D5 F#4 F#4/h E4/q B4/h A4/q D4/q. D5/8 D5/q D5/h",
      },
    ],
  },
  {
    id: "tchaikovsky-waltz",
    title: "Serenade for Strings, Waltz (opening)",
    by: "Pyotr Ilyich Tchaikovsky",
    level: "Easy",
    tempo: 140,
    time: "3/4",
    key: "G",
    parts: [
      {
        clef: "treble",
        notes: "R/q B3 C4 D4 E4 F#4 G4/h A4/q B4/8 R/8 D4/h R/q G4 A4 B4 A4 B4 D5/8 R/8 G4/q B4 A4/h.",
      },
    ],
  },
  {
    id: "minuet-in-g",
    title: "Minuet in G",
    by: "Christian Petzold",
    level: "Intermediate",
    tempo: 110,
    time: "3/4",
    key: "G",
    parts: [
      {
        clef: "treble",
        notes:
          "D5/q G4/8 A4 B4 C5 D5/q G4 G4 E5/q C5/8 D5 E5 F#5 G5/q G4 G4 " +
          "C5/q D5/8 C5 B4 A4 B4/q C5/8 B4 A4 G4 F#4/q G4/8 A4 B4 G4 A4/h.",
      },
    ],
  },
  {
    id: "greensleeves",
    title: "Greensleeves",
    by: "Traditional",
    level: "Intermediate",
    tempo: 100,
    time: "3/4",
    pickup: 1,
    parts: [
      {
        clef: "treble",
        notes:
          "A4/q C5/h D5/q E5/q. F5/8 E5/q D5/h B4/q G4/q. A4/8 B4/q C5/h A4/q " +
          "A4/q. G#4/8 A4/q B4/h G#4/q E4/h A4/q C5/h D5/q E5/q. F5/8 E5/q " +
          "D5/h B4/q G4/q. A4/8 B4/q C5/q. B4/8 A4/q G#4/q. F#4/8 G#4/q A4/h",
      },
    ],
  },
  {
    id: "fur-elise",
    title: "Für Elise (opening)",
    by: "Ludwig van Beethoven",
    level: "Intermediate",
    tempo: 80,
    time: "3/4",
    pickup: 1,
    parts: [
      {
        clef: "treble",
        notes:
          "E5/8 D#5 E5 D#5 E5 B4 D5 C5 A4/q R/8 C4 E4 A4 B4/q R/8 E4 G#4 B4 C5/q R/8 E4 " +
          "E5 D#5 E5 D#5 E5 B4 D5 C5 A4/q R/8 C4 E4 A4 B4/q R/8 E4 C5 B4 A4/h",
      },
    ],
  },
  {
    id: "canon-in-d",
    title: "Canon in D",
    by: "Johann Pachelbel",
    level: "Intermediate",
    tempo: 80,
    time: "4/4",
    key: "D",
    parts: [
      {
        clef: "treble",
        notes: "F#5/h E5 D5 C#5 B4 A4 B4 C#5 D4/q F#4 A4 G4 F#4 D4 F#4 E4 D4 B3 D4 A4 G4 B4 A4 G4",
      },
      {
        clef: "bass",
        notes: "D3/h A2 B2 F#2 G2 D2 G2 A2 D3 A2 B2 F#2 G2 D2 G2 A2",
      },
    ],
  },
  {
    id: "mountain-king",
    title: "In the Hall of the Mountain King (opening)",
    by: "Edvard Grieg",
    level: "Intermediate",
    tempo: 120,
    time: "4/4",
    parts: [
      {
        clef: "treble",
        notes:
          "A3/8 B3 C4 D4 E4 C4 E4/q D#4/8 B3 D#4/q D4/8 Bb3 D4/q A3/8 B3 C4 D4 E4 C4 E4 A4 G4 E4 C4 " +
          "E4 G4/h A3/8 B3 C4 D4 E4 C4 E4/q D#4/8 B3 D#4/q D4/8 Bb3 D4/q A3/8 B3 C4 D4 E4 C4 E4 A4 " +
          "G4 E4 C4 E4 G4/h",
      },
    ],
  },
  {
    id: "haydn-trumpet",
    title: "Trumpet Concerto, Finale (theme)",
    by: "Joseph Haydn",
    level: "Intermediate",
    tempo: 100,
    time: "2/4",
    key: "Eb",
    parts: [
      {
        clef: "treble",
        notes:
          "Bb4/q. Eb5/8 C5/q. Eb5/8 D5/8 F5 Bb4 D5 Eb5/q R/8 Eb5 D5/8 F5 Bb4 D5 Eb5/q R/8 Eb5 D5/16 " +
          "Eb5 F5 D5 Bb4 C5 D5 Bb4 Eb5/q. F5/16 G5 Ab5/8 Ab5 G5 G5 F5/8 F5 Eb5 Eb5 D5/16 Eb5 F5 G5 " +
          "F5 Eb5 D5 C5 Bb4/q R/q Bb4/q. Eb5/8 C5/q. Eb5/8 D5/8 F5 Bb4 D5 Eb5/q R/8 Eb5 D5/8 F5 Bb4 " +
          "D5 Eb5/q R/8 Eb5 D5/16 Eb5 F5 D5 Bb4 C5 D5 Bb4 Eb5/q. F5/16 G5 Ab5/8 Ab5 G5 G5 F5/8 F5 " +
          "Eb5 Eb5 F5/16 G5 Ab5 F5 D5 Eb5 F5 D5 Eb5/q R/q",
      },
    ],
  },
  {
    id: "beethoven-5",
    title: "Symphony No. 5 (opening)",
    by: "Ludwig van Beethoven",
    level: "Intermediate",
    tempo: 160,
    time: "2/4",
    key: "Eb",
    parts: [
      {
        clef: "treble",
        notes:
          "R/8 G4/8 G4 G4 Eb4/h R/8 F4 F4 F4 D4/h R/h R/8 G4 G4 G4 Eb4/8 Ab4 Ab4 Ab4 G4/8 Eb5 Eb5 " +
          "Eb5 C5/h R/8 G4 G4 G4 D4/8 Ab4 Ab4 Ab4 G4/8 F5 F5 F5 D5/h R/8 G5 G5 F5 Eb5/h D5/8 G5 G5 " +
          "F5 Eb5/h D5/8 G5 G5 F5 Eb5/q R/q C5/q R/q G5/h R/8 Ab4 Ab4 Ab4 F4/h",
      },
    ],
  },
  {
    id: "eine-kleine",
    title: "Eine kleine Nachtmusik (opening)",
    by: "Wolfgang Amadeus Mozart",
    level: "Advanced",
    tempo: 120,
    time: "4/4",
    key: "G",
    parts: [
      {
        clef: "treble",
        notes: "G5/q. D5/8 G5/q. D5/8 G5/8 D5 G5 B5 D6/h C6/q. A5/8 C6/q. A5/8 C6/8 A5 F#5 A5 D5/h",
      },
    ],
  },
  {
    id: "rondo-alla-turca",
    title: "Rondo alla Turca (opening)",
    by: "Wolfgang Amadeus Mozart",
    level: "Advanced",
    tempo: 120,
    time: "2/4",
    pickup: 1,
    parts: [
      {
        clef: "treble",
        notes:
          "B4/16 A4 G#4 A4 C5/8 R/8 D5/16 C5 B4 C5 E5/8 R/8 " +
          "F5/16 E5 D#5 E5 B5 A5 G#5 A5 B5 A5 G#5 A5 C6/q A5/8 C6/8",
      },
    ],
  },
  {
    id: "prelude-in-c",
    title: "Prelude in C (opening)",
    by: "Johann Sebastian Bach",
    level: "Advanced",
    tempo: 90,
    time: "4/4",
    parts: [
      {
        // Each half bar: the left hand plays two notes, then the right hand a broken chord.
        clef: "treble",
        notes:
          "R/8 G4/16 C5 E5 G4 C5 E5 R/8 G4/16 C5 E5 G4 C5 E5 " +
          "R/8 A4/16 D5 F5 A4 D5 F5 R/8 A4/16 D5 F5 A4 D5 F5 " +
          "R/8 G4/16 D5 F5 G4 D5 F5 R/8 G4/16 D5 F5 G4 D5 F5 " +
          "R/8 G4/16 C5 E5 G4 C5 E5 R/8 G4/16 C5 E5 G4 C5 E5",
      },
      {
        // The two low notes keep sounding under the broken chord.
        clef: "bass",
        notes:
          "C4/16 E4/q. R/16 C4/16 E4/q. R/16 C4/16 D4/q. R/16 C4/16 D4/q. R/16 " +
          "B3/16 D4/q. R/16 B3/16 D4/q. R/16 C4/16 E4/q. R/16 C4/16 E4/q. R/16",
      },
    ],
  },
  {
    id: "gymnopedie",
    title: "Gymnopédie No. 1 (opening)",
    by: "Erik Satie",
    level: "Advanced",
    tempo: 90,
    time: "3/4",
    key: "D",
    parts: [
      {
        clef: "treble",
        notes: "R/h. R/h. R/q F#5 A5 G5 F#5 C#5 B4 C#5 D5 A4/h. F#4/h. F#4/h.",
      },
      {
        clef: "bass",
        notes:
          "G2/q B3+D4+F#4/h D2/q A3+C#4+F#4/h G2/q B3+D4+F#4/h D2/q A3+C#4+F#4/h " +
          "G2/q B3+D4+F#4/h D2/q A3+C#4+F#4/h G2/q B3+D4+F#4/h D2/q A3+C#4+F#4/h",
      },
    ],
  },
];

/** Turn one part's text into events: [{ notes: [note, ...], duration }]. */
export function parseEvents(text) {
  let duration = "q";
  const words = text.trim().split(/\s+/).filter(Boolean); // an empty part (a hand with no notes yet) has none
  return words.map((word) => {
    const [pitches, length] = word.split("/");
    if (length) duration = length;
    if (!Object.hasOwn(DURATIONS, duration)) throw new Error(`Unknown note length "${duration}" in "${word}"`);
    const notes = pitches === "R" ? [] : pitches.split("+").map((p) => {
      const note = parseNote(p);
      // A shared link can hold any octave: only notes a MIDI file (and a big piano) can have.
      if (toMidi(note) < 0 || toMidi(note) > 127) throw new Error(`Note "${p}" is too high or too low`);
      delete note.duration; // the length belongs to the event
      return note;
    });
    return { notes, duration };
  });
}

/** "3/4" → { beats: 3, unit: 4 }. */
export function parseTime(text = "4/4") {
  const [beats, unit] = text.split("/").map(Number);
  if (!(beats > 0 && [2, 4, 8].includes(unit))) throw new Error(`Unknown time signature "${text}"`);
  return { beats, unit };
}

/** A song from the list above, as the app's song model (see song.js). */
export function songFromText(song) {
  const time = parseTime(song.time);
  // A shared link can hold anything: only the two clefs, and a pickup shorter than a bar.
  const pickup = Number(song.pickup);
  return {
    parts: song.parts.map((part) => ({ clef: part.clef === "bass" ? "bass" : "treble", events: parseEvents(part.notes ?? "") })),
    time,
    ...(pickup > 0 && pickup < (time.beats * 4) / time.unit && { pickup }),
    ...(song.key && KEYS[song.key] !== undefined && KEYS[song.key] !== 0 && { key: song.key }),
  };
}

/** The other way round: the app's song as text, like the songs above (used by share links). */
export function songToText(song) {
  const { beats, unit } = timeOf(song);
  return {
    time: `${beats}/${unit}`,
    ...(song.pickup && { pickup: song.pickup }),
    ...(song.key && { key: song.key }),
    parts: song.parts.map((part) => {
      let last = null;
      const words = part.events.map((event) => {
        const pitches = event.notes.length ? event.notes.map((n) => `${n.letter}${n.accidental}${n.octave}`).join("+") : "R";
        const word = event.duration === last ? pitches : `${pitches}/${event.duration}`;
        last = event.duration;
        return word;
      });
      return { clef: part.clef, notes: words.join(" ") };
    }),
  };
}
