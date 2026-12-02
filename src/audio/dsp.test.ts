import { describe, expect, it } from 'vitest';
import {
  averageHarmonicFrames,
  computeFourierWaveform,
  computeRmsGainScale,
  detectPitchAutocorrelation,
  extractHarmonicsFromFft
} from './dsp';

function makeHarmonicSignal(
  f0: number,
  harmonics: number[],
  sampleRate: number,
  length: number
): Float32Array {
  const buf = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    let sum = 0;
    for (let k = 0; k < harmonics.length; k++) {
      sum += harmonics[k] * Math.sin(2 * Math.PI * f0 * (k + 1) * t);
    }
    buf[i] = sum * 0.4;
  }
  return buf;
}

describe('dsp.ts', () => {
  it('computes energy-balanced RMS gain scale and returns 0 for silence', () => {
    expect(computeRmsGainScale([0, 0, 0, 0, 0], 5)).toBe(0);
    const sineScale = computeRmsGainScale([1, 0, 0, 0, 0], 5);
    expect(sineScale).toBeCloseTo(0.34, 4);

    // 4 equal harmonics have RMS = 2, so scale should be half of a single sine
    const fourEqual = computeRmsGainScale([1, 1, 1, 1, 0], 5);
    expect(fourEqual).toBeCloseTo(0.17, 4);
  });

  it('evaluates Fourier waveform with signs and phase offsets accurately', () => {
    const { values, peak } = computeFourierWaveform([1, 0, 0], 3, {
      samples: 101,
      cycles: 1
    });
    expect(values[0]).toBeCloseTo(0, 4);
    expect(values[25]).toBeCloseTo(1, 3);
    expect(values[75]).toBeCloseTo(-1, 3);
    expect(peak).toBeCloseTo(1, 3);

    // Phase shift of +pi/2 turns sin into cos (starts at 1)
    const shifted = computeFourierWaveform([1, 0, 0], 3, {
      samples: 101,
      cycles: 1,
      phaseOffsets: [Math.PI / 2, 0, 0]
    });
    expect(shifted.values[0]).toBeCloseTo(1, 3);
  });

  it('detects fundamental pitch across musical range even with rich harmonics', () => {
    const sampleRate = 44100;
    const testCases = [
      { f0: 110.0, harmonics: [1.0, 0.8, 0.6, 0.4] },       // A2
      { f0: 261.63, harmonics: [1.0, 0.05, 0.75, 0.05, 0.4] }, // C4 Clarinet
      { f0: 440.0, harmonics: [0.35, 0.65, 1.0, 0.85, 0.6] },  // A4 Oboe (strong 3rd harmonic!)
      { f0: 880.0, harmonics: [1.0, 0.35, 0.15] }           // A5 Flute
    ];

    for (const tc of testCases) {
      const sig = makeHarmonicSignal(tc.f0, tc.harmonics, sampleRate, 2048);
      const res = detectPitchAutocorrelation(sig, sampleRate);
      expect(res.freq).not.toBeNull();
      expect(Math.abs((res.freq ?? 0) - tc.f0)).toBeLessThan(1.5);
      expect(res.clarity).toBeGreaterThan(0.9);
    }
  });

  it('rejects silence and low-amplitude background room noise', () => {
    const sampleRate = 44100;
    const silence = new Float32Array(2048);
    expect(detectPitchAutocorrelation(silence, sampleRate).freq).toBeNull();

    // Weak pseudo-random chatter below noise gate
    const weakNoise = new Float32Array(2048);
    for (let i = 0; i < weakNoise.length; i++) {
      weakNoise[i] = Math.sin(i * 12.9898) * 0.002;
    }
    expect(detectPitchAutocorrelation(weakNoise, sampleRate).freq).toBeNull();
  });

  it('extracts normalized harmonic amplitudes from an FFT spectrum accurately', () => {
    const sampleRate = 44100;
    const fftSize = 8192;
    const binHz = sampleRate / fftSize;
    const f0 = 261.63;
    const expected = [1.0, 0.05, 0.75, 0.05, 0.45, 0.04, 0.26, 0.03, 0.15, 0, 0.08, 0];

    const spectrum = new Float32Array(fftSize / 2);
    expected.forEach((amp, idx) => {
      const targetBin = Math.round(((idx + 1) * f0) / binHz);
      spectrum[targetBin] = amp * 50;
      if (targetBin > 1) spectrum[targetBin - 1] = amp * 15;
      if (targetBin < spectrum.length - 1) spectrum[targetBin + 1] = amp * 15;
    });

    const extracted = extractHarmonicsFromFft(spectrum, sampleRate, fftSize, f0, 12);
    expect(extracted).toHaveLength(12);
    expected.forEach((amp, idx) => {
      expect(Math.abs(extracted[idx] - amp)).toBeLessThan(0.035);
    });
  });

  it('averages multiple captured harmonic frames and gates tiny noise floor', () => {
    const frames = [
      [1.0, 0.5, 0.01, 0.25, 0, 0, 0, 0, 0, 0, 0, 0],
      [0.9, 0.45, 0.01, 0.22, 0, 0, 0, 0, 0, 0, 0, 0],
      [1.0, 0.52, 0.01, 0.24, 0, 0, 0, 0, 0, 0, 0, 0]
    ];
    const avg = averageHarmonicFrames(frames, 12);
    expect(avg[0]).toBe(1);
    expect(avg[1]).toBeGreaterThan(0.48);
    expect(avg[1]).toBeLessThan(0.54);
    expect(avg[2]).toBe(0); // gated below 3%
    expect(avg[3]).toBeGreaterThan(0.22);
  });
});
