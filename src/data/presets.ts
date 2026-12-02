export interface AdsrParams {
  attack: number;  // seconds
  decay: number;   // seconds
  sustain: number; // 0..1 amplitude
  release: number; // seconds
}

export type PresetCategory = 'acoustic' | 'waveform';

export interface InstrumentPreset {
  id: string;
  name: string;
  category: PresetCategory;
  harmonics: readonly number[]; // length 12, amplitudes in [0, 1]
  signs?: readonly number[];    // optional +1 / -1 for exact geometric waveforms
  adsr: AdsrParams;
  acousticInsight: string;
  quizEligible: boolean;
}

export interface EnsembleDemo {
  id: string;
  name: string;
  description: string;
  voices: readonly {
    presetId: string;
    midi: number;
    volume: number;
  }[];
}

export const DEFAULT_ADSR: AdsrParams = {
  attack: 0.04,
  decay: 0.12,
  sustain: 0.85,
  release: 0.24
};

export const PRESETS: readonly InstrumentPreset[] = [
  // ---- Acoustic Instruments ----
  {
    id: 'flute',
    name: 'Flute',
    category: 'acoustic',
    harmonics: [1.0, 0.42, 0.18, 0.06, 0.03, 0.01, 0, 0, 0, 0, 0, 0],
    adsr: { attack: 0.09, decay: 0.14, sustain: 0.84, release: 0.28 },
    acousticInsight: 'Dominated by the fundamental plus gentle 2nd & 3rd overtones — airy and pure even with just 5 harmonics.',
    quizEligible: true
  },
  {
    id: 'clarinet',
    name: 'Clarinet',
    category: 'acoustic',
    harmonics: [1.0, 0.05, 0.75, 0.05, 0.45, 0.04, 0.26, 0.03, 0.15, 0.02, 0.08, 0.01],
    adsr: { attack: 0.05, decay: 0.12, sustain: 0.86, release: 0.22 },
    acousticInsight: 'A closed cylindrical bore suppresses even harmonics — strong odd harmonics (1, 3, 5, 7) create a woody, hollow color.',
    quizEligible: true
  },
  {
    id: 'saxophone',
    name: 'Saxophone',
    category: 'acoustic',
    harmonics: [1.0, 0.86, 0.72, 0.56, 0.34, 0.24, 0.16, 0.12, 0.08, 0.05, 0.03, 0.02],
    adsr: { attack: 0.045, decay: 0.14, sustain: 0.86, release: 0.22 },
    acousticInsight: 'Uses a single reed like the clarinet, but its conical brass bore produces strong even AND odd harmonics for a warm, rich voice.',
    quizEligible: true
  },
  {
    id: 'oboe',
    name: 'Oboe',
    category: 'acoustic',
    harmonics: [0.32, 0.65, 1.0, 0.86, 0.64, 0.46, 0.34, 0.25, 0.18, 0.13, 0.09, 0.06],
    adsr: { attack: 0.045, decay: 0.12, sustain: 0.85, release: 0.18 },
    acousticInsight: 'Its double reed boosts a nasal peak around harmonics 3–5 that is actually louder than the fundamental.',
    quizEligible: true
  },
  {
    id: 'violin',
    name: 'Violin',
    category: 'acoustic',
    harmonics: [1.0, 0.78, 0.58, 0.46, 0.38, 0.32, 0.27, 0.22, 0.18, 0.14, 0.11, 0.08],
    adsr: { attack: 0.16, decay: 0.15, sustain: 0.88, release: 0.32 },
    acousticInsight: 'A bowed string slips and catches in a sawtooth motion, creating a lush cascade of both even and odd harmonics.',
    quizEligible: true
  },
  {
    id: 'trumpet',
    name: 'Trumpet',
    category: 'acoustic',
    harmonics: [0.62, 0.90, 1.0, 0.88, 0.74, 0.58, 0.45, 0.34, 0.26, 0.18, 0.12, 0.08],
    adsr: { attack: 0.032, decay: 0.14, sustain: 0.82, release: 0.18 },
    acousticInsight: 'The flared brass bell radiates strong upper harmonics (2–8) for bright punch — try comparing 5 vs. 12 harmonics!',
    quizEligible: true
  },
  {
    id: 'horn',
    name: 'French Horn',
    category: 'acoustic',
    harmonics: [1.0, 0.82, 0.56, 0.34, 0.19, 0.10, 0.05, 0.02, 0.01, 0, 0, 0],
    adsr: { attack: 0.085, decay: 0.15, sustain: 0.84, release: 0.28 },
    acousticInsight: 'Warm, mellow brass — rich low overtones (2nd–4th) that roll off gently above the 5th harmonic.',
    quizEligible: true
  },
  {
    id: 'piano',
    name: 'Piano',
    category: 'acoustic',
    harmonics: [1.0, 0.68, 0.42, 0.28, 0.22, 0.15, 0.11, 0.08, 0.05, 0.03, 0.02, 0.01],
    adsr: { attack: 0.005, decay: 0.82, sustain: 0.10, release: 0.48 },
    acousticInsight: 'Felt hammers strike taut steel strings — a balanced harmonic roll-off paired with an instant percussive strike and long decay.',
    quizEligible: true
  },
  {
    id: 'guitar',
    name: 'Acoustic Guitar',
    category: 'acoustic',
    harmonics: [1.0, 0.74, 0.48, 0.24, 0.28, 0.16, 0.10, 0.08, 0.05, 0.03, 0.02, 0.01],
    adsr: { attack: 0.006, decay: 0.72, sustain: 0.14, release: 0.45 },
    acousticInsight: 'A plucked string starts instantly and fades away — toggle the ADSR envelope off to hear how much pluck shape matters!',
    quizEligible: true
  },
  {
    id: 'organ',
    name: 'Pipe Organ',
    category: 'acoustic',
    harmonics: [1.0, 0.82, 0.45, 0.76, 0.22, 0.40, 0.14, 0.52, 0.08, 0.16, 0.06, 0.22],
    adsr: { attack: 0.025, decay: 0.05, sustain: 0.96, release: 0.28 },
    acousticInsight: 'Octave-stacked pipes (1×, 2×, 4×, 8×) with steady air pressure and almost flat sustain.',
    quizEligible: true
  },
  {
    id: 'bells',
    name: 'Tubular Bells',
    category: 'acoustic',
    harmonics: [0.12, 0.45, 1.0, 0.68, 0.18, 0.52, 0.10, 0.32, 0.24, 0.08, 0.14, 0.10],
    adsr: { attack: 0.004, decay: 0.92, sustain: 0.08, release: 0.85 },
    acousticInsight: 'Orchestral chimes have a very faint fundamental and a booming 3rd harmonic (+5th) with shimmering upper partials — your brain infers the pitch from the overtone spacing!',
    quizEligible: true
  },

  // ---- Classic Waveforms ----
  {
    id: 'sine',
    name: 'Pure Sine',
    category: 'waveform',
    harmonics: [1.0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    adsr: { attack: 0.03, decay: 0.1, sustain: 0.9, release: 0.25 },
    acousticInsight: 'Fundamental frequency only — zero overtones. The pure mathematical building block of every other sound.',
    quizEligible: false
  },
  {
    id: 'square',
    name: 'Square Wave',
    category: 'waveform',
    harmonics: [1.0, 0, 0.33, 0, 0.20, 0, 0.14, 0, 0.11, 0, 0.09, 0],
    adsr: { attack: 0.02, decay: 0.05, sustain: 0.92, release: 0.18 },
    acousticInsight: 'Odd harmonics only (1/n) — creates flat steps with crisp corner ripples (Gibbs phenomenon). Cousin of the Clarinet!',
    quizEligible: false
  },
  {
    id: 'sawtooth',
    name: 'Sawtooth Wave',
    category: 'waveform',
    harmonics: [1.0, 0.50, 0.33, 0.25, 0.20, 0.17, 0.14, 0.13, 0.11, 0.10, 0.09, 0.08],
    signs: [1, -1, 1, -1, 1, -1, 1, -1, 1, -1, 1, -1],
    adsr: { attack: 0.02, decay: 0.06, sustain: 0.90, release: 0.18 },
    acousticInsight: 'Every integer harmonic dropping as 1/n — sharp ramps and vertical drops. The mathematical cousin of a bowed Violin!',
    quizEligible: false
  },
  {
    id: 'triangle',
    name: 'Triangle Wave',
    category: 'waveform',
    harmonics: [1.0, 0, 0.11, 0, 0.04, 0, 0.02, 0, 0.01, 0, 0.01, 0],
    signs: [1, 1, -1, 1, 1, 1, -1, 1, 1, 1, -1, 1],
    adsr: { attack: 0.03, decay: 0.08, sustain: 0.90, release: 0.22 },
    acousticInsight: 'Odd harmonics dropping fast as 1/n² — crisp geometric triangle peaks with a soft, flute-like tone.',
    quizEligible: false
  },
  {
    id: 'pulse',
    name: 'Pulse / Spike',
    category: 'waveform',
    harmonics: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0],
    signs: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    adsr: { attack: 0.02, decay: 0.06, sustain: 0.88, release: 0.18 },
    acousticInsight: 'All 12 harmonics at equal strength add together into tall sharp needles — ultra-bright, buzzy reed/synth character.',
    quizEligible: false
  },
  {
    id: 'even',
    name: 'Even-Only Arch',
    category: 'waveform',
    harmonics: [1.0, 0.55, 0, 0.28, 0, 0.18, 0, 0.13, 0, 0.09, 0, 0.07],
    adsr: { attack: 0.03, decay: 0.08, sustain: 0.90, release: 0.20 },
    acousticInsight: 'Fundamental plus even harmonics only (2×, 4×, 6×…) — creates asymmetric arches, the exact opposite of a Square wave.',
    quizEligible: false
  }
];

export const PRESET_MAP: Readonly<Record<string, InstrumentPreset>> = Object.fromEntries(
  PRESETS.map((p) => [p.id, p])
);

export const QUIZ_PRESETS: readonly InstrumentPreset[] = PRESETS.filter((p) => p.quizEligible);

export const ENSEMBLE_DEMOS: readonly EnsembleDemo[] = [
  {
    id: 'c-major-triad',
    name: 'C Major Triad (3 Instruments)',
    description: 'French Horn (C3) + Clarinet (G3) + Flute (E4) — hear how distinct timbres blend in harmony.',
    voices: [
      { presetId: 'horn', midi: 48, volume: 0.88 },
      { presetId: 'clarinet', midi: 55, volume: 0.82 },
      { presetId: 'flute', midi: 64, volume: 0.84 }
    ]
  },
  {
    id: 'same-pitch-compare',
    name: 'Same Note A/B (C4 × 3)',
    description: 'Flute, Clarinet, and Oboe all tuned to Middle C4 — use Solo (S) to compare timbre at identical pitch!',
    voices: [
      { presetId: 'flute', midi: 60, volume: 0.85 },
      { presetId: 'clarinet', midi: 60, volume: 0.85 },
      { presetId: 'oboe', midi: 60, volume: 0.85 }
    ]
  }
];
