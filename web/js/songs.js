// songs.js — short pieces to load onto the staff, all in the public domain.
//
// Each part is written as text, one event per word:
//   "C4/q E4 G4/h"   a note, then its length after "/" (w h q 8 16); the length
//                    carries over to the next notes until it changes
//   "G4/q. A4/8"     a "." makes it a dotted note, one and a half times as long
//   "C4+E4+G4/h"     notes joined with + sound together (a chord)
//   "R/q"            a rest (silence)
// Sharps and flats are written on every note (F#4, Bb3): there are no key signatures.
// time is the time signature ("3/4"); pickup the beats before the first full bar.
import { parseNote, DURATIONS } from "./music.js";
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
    id: "minuet-in-g",
    title: "Minuet in G",
    by: "Christian Petzold",
    level: "Intermediate",
    tempo: 110,
    time: "3/4",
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
    id: "eine-kleine",
    title: "Eine kleine Nachtmusik (opening)",
    by: "Wolfgang Amadeus Mozart",
    level: "Advanced",
    tempo: 120,
    time: "4/4",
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
  return text
    .trim()
    .split(/\s+/)
    .map((word) => {
      const [pitches, length] = word.split("/");
      if (length) duration = length;
      if (!DURATIONS[duration]) throw new Error(`Unknown note length "${duration}" in "${word}"`);
      const notes = pitches === "R" ? [] : pitches.split("+").map((p) => {
        const note = parseNote(p);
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
  return {
    parts: song.parts.map((part) => ({ clef: part.clef, events: parseEvents(part.notes) })),
    time: parseTime(song.time),
    ...(song.pickup && { pickup: song.pickup }),
  };
}

/** The other way round: the app's song as text, like the songs above (used by share links). */
export function songToText(song) {
  const { beats, unit } = timeOf(song);
  return {
    time: `${beats}/${unit}`,
    ...(song.pickup && { pickup: song.pickup }),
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
