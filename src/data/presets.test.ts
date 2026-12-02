import { describe, expect, it } from 'vitest';
import { ALL_NOTES, freqToNearestNote, MAX_HARMONICS, midiToFreq } from './notes';
import { ENSEMBLE_DEMOS, PRESET_MAP, PRESETS, QUIZ_PRESETS } from './presets';

describe('notes.ts & presets.ts integrity', () => {
  it('computes accurate equal-temperament frequencies', () => {
    expect(midiToFreq(69)).toBeCloseTo(440, 4);
    expect(midiToFreq(60)).toBeCloseTo(261.6256, 3);
    expect(ALL_NOTES[0].name).toBe('C2');
    expect(ALL_NOTES[ALL_NOTES.length - 1].name).toBe('C6');
  });

  it('matches frequencies to nearest musical notes with cents offset', () => {
    const a4 = freqToNearestNote(440);
    expect(a4.name).toBe('A4');
    expect(a4.centsOff).toBe(0);

    const sharpC4 = freqToNearestNote(265);
    expect(sharpC4.name).toBe('C4');
    expect(sharpC4.centsOff).toBeGreaterThan(15);
  });

  it('defines 17 valid presets with 12 normalized harmonics and valid ADSR bounds', () => {
    expect(PRESETS.length).toBe(17);
    expect(PRESET_MAP.sine.category).toBe('waveform');
    expect(PRESET_MAP.saxophone.category).toBe('acoustic');
    expect(PRESET_MAP.piano.category).toBe('acoustic');
    expect(PRESET_MAP.bells.category).toBe('acoustic');
    expect(PRESET_MAP.bells.harmonics[2]).toBe(1); // dominant 3rd harmonic on tubular bells
    expect(QUIZ_PRESETS.length).toBe(11);

    for (const preset of PRESETS) {
      expect(preset.harmonics).toHaveLength(MAX_HARMONICS);
      for (const h of preset.harmonics) {
        expect(h).toBeGreaterThanOrEqual(0);
        expect(h).toBeLessThanOrEqual(1);
      }
      if (preset.signs) {
        expect(preset.signs).toHaveLength(MAX_HARMONICS);
      }
      expect(preset.adsr.attack).toBeGreaterThan(0);
      expect(preset.adsr.decay).toBeGreaterThan(0);
      expect(preset.adsr.sustain).toBeGreaterThan(0);
      expect(preset.adsr.sustain).toBeLessThanOrEqual(1);
      expect(preset.adsr.release).toBeGreaterThan(0);
      expect(preset.acousticInsight.length).toBeGreaterThan(15);
    }
  });

  it('references only valid preset IDs in ensemble demos', () => {
    for (const demo of ENSEMBLE_DEMOS) {
      expect(demo.voices.length).toBeGreaterThanOrEqual(2);
      for (const v of demo.voices) {
        expect(PRESET_MAP[v.presetId]).toBeDefined();
      }
    }
  });
});
