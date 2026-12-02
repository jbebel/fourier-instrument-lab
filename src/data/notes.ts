export interface MusicalNote {
  midi: number;
  name: string;
  octave: number;
  freq: number;
}

export interface NearestNoteMatch {
  midi: number;
  name: string;
  freq: number;
  centsOff: number;
}

export const MAX_HARMONICS = 12;

export const MIN_MIDI = 36; // C2 (65.41 Hz)
export const MAX_MIDI = 84; // C6 (1046.50 Hz)

export const HARMONIC_INTERVALS: readonly string[] = [
  'Fund',
  'Oct',
  '+5th',
  '2 Oct',
  '+M3',
  '+5th',
  'm7*',
  '3 Oct',
  '+M2',
  '+M3',
  '+4*',
  '+5th'
] as const;

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function midiToNoteName(midi: number): string {
  const pitchClass = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  return `${NOTE_NAMES[pitchClass]}${octave}`;
}

export const ALL_NOTES: readonly MusicalNote[] = Array.from(
  { length: MAX_MIDI - MIN_MIDI + 1 },
  (_, idx) => {
    const midi = MIN_MIDI + idx;
    return {
      midi,
      name: midiToNoteName(midi),
      octave: Math.floor(midi / 12) - 1,
      freq: midiToFreq(midi)
    };
  }
);

export function getNoteByMidi(midi: number): MusicalNote {
  const clamped = Math.max(MIN_MIDI, Math.min(MAX_MIDI, Math.round(midi)));
  return ALL_NOTES[clamped - MIN_MIDI];
}

export function freqToNearestNote(hz: number): NearestNoteMatch {
  const exactMidi = 69 + 12 * Math.log2(hz / 440);
  const roundedMidi = Math.round(exactMidi);
  const clampedMidi = Math.max(MIN_MIDI, Math.min(MAX_MIDI, roundedMidi));
  const targetFreq = midiToFreq(clampedMidi);
  const centsOff = Math.round(1200 * Math.log2(hz / targetFreq));
  return {
    midi: clampedMidi,
    name: midiToNoteName(clampedMidi),
    freq: targetFreq,
    centsOff
  };
}

export function formatHz(hz: number): string {
  if (hz >= 1000) {
    return `${(hz / 1000).toFixed(2)}k`;
  }
  return `${Math.round(hz)}`;
}
