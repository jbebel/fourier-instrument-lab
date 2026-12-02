import { MAX_HARMONICS } from '../data/notes';

export interface PitchDetectionResult {
  freq: number | null;
  clarity: number; // 0..1 confidence
  rms: number;     // 0..1 signal loudness
}

/**
 * Energy-balanced RMS loudness normalization so Pure Sine (1 harmonic)
 * and Trumpet / Pulse (12 loud harmonics) stay at comfortable, balanced loudness.
 */
export function computeRmsGainScale(harmonics: readonly number[], activeCount: number): number {
  const limit = Math.min(activeCount, harmonics.length);
  let sumSq = 0;
  for (let i = 0; i < limit; i++) {
    const a = harmonics[i];
    sumSq += a * a;
  }
  const rms = Math.sqrt(sumSq);
  return rms > 0.001 ? 0.34 / rms : 0;
}

/**
 * Evaluates a single cycle (or multiple cycles) of the Fourier sum for visualization.
 * Supports optional per-harmonic phase offsets (in radians) and signs (+1 / -1).
 */
export function computeFourierWaveform(
  harmonics: readonly number[],
  activeCount: number,
  options?: {
    samples?: number;
    cycles?: number;
    signs?: readonly number[];
    phaseOffsets?: readonly number[];
  }
): { values: Float32Array; peak: number } {
  const samples = options?.samples ?? 360;
  const cycles = options?.cycles ?? 2;
  const signs = options?.signs;
  const phaseOffsets = options?.phaseOffsets;

  const limit = Math.min(activeCount, harmonics.length);
  const values = new Float32Array(samples);
  let peak = 0.001;

  for (let i = 0; i < samples; i++) {
    const theta = (i / (samples - 1)) * cycles * Math.PI * 2;
    let y = 0;
    for (let k = 0; k < limit; k++) {
      const amp = harmonics[k];
      if (amp <= 0) continue;
      const sign = signs ? (signs[k] ?? 1) : 1;
      const phase = phaseOffsets ? (phaseOffsets[k] ?? 0) : 0;
      y += amp * sign * Math.sin((k + 1) * theta + phase);
    }
    values[i] = y;
    const absY = Math.abs(y);
    if (absY > peak) peak = absY;
  }

  return { values, peak };
}

/**
 * Generates deterministic or random phase offsets in [0, 2π) for the
 * Ohm's Acoustic Law "Randomize Phase" demonstration.
 */
export function generateRandomPhases(count = MAX_HARMONICS, rng: () => number = Math.random): number[] {
  return Array.from({ length: count }, (_, idx) => (idx === 0 ? 0 : rng() * Math.PI * 2));
}

/**
 * Normalized autocorrelation pitch detector for musical instruments and singing voice.
 * Detects fundamentals between 68 Hz (C#2) and 1200 Hz (D6) with parabolic peak refinement
 * and an RMS noise gate to ignore quiet background room chatter.
 */
export function detectPitchAutocorrelation(
  timeDomain: Float32Array,
  sampleRate: number,
  options?: { minFreq?: number; maxFreq?: number; minRms?: number; minClarity?: number }
): PitchDetectionResult {
  const minFreq = options?.minFreq ?? 68;
  const maxFreq = options?.maxFreq ?? 1200;
  const minRms = options?.minRms ?? 0.012;
  const minClarity = options?.minClarity ?? 0.72;

  const n = timeDomain.length;
  let sumSq = 0;
  let mean = 0;
  for (let i = 0; i < n; i++) {
    mean += timeDomain[i];
  }
  mean /= n;

  const centered = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const v = timeDomain[i] - mean;
    centered[i] = v;
    sumSq += v * v;
  }

  const rms = Math.sqrt(sumSq / n);
  if (rms < minRms) {
    return { freq: null, clarity: 0, rms };
  }

  const minLag = Math.max(2, Math.floor(sampleRate / maxFreq));
  const maxLag = Math.min(Math.floor(n / 2), Math.ceil(sampleRate / minFreq));
  if (maxLag <= minLag + 2) {
    return { freq: null, clarity: 0, rms };
  }

  // Normalized Square Difference Function (McLeod Pitch Method / NSDF)
  // Produces sharp peaks in [-1, 1] and naturally resists octave-doubling errors.
  const nsdf = new Float32Array(maxLag + 1);
  for (let lag = minLag; lag <= maxLag; lag++) {
    let acf = 0;
    let norm = 0;
    const limit = n - lag;
    for (let i = 0; i < limit; i++) {
      const a = centered[i];
      const b = centered[i + lag];
      acf += a * b;
      norm += a * a + b * b;
    }
    nsdf[lag] = norm > 1e-12 ? (2 * acf) / norm : 0;
  }

  // Find positive lobes and select the first strong peak (prevents subharmonic / octave-down errors)
  interface Peak {
    lag: number;
    val: number;
  }
  const peaks: Peak[] = [];
  let inPositive = false;
  let bestLagInLobe = -1;
  let bestValInLobe = -1;

  for (let lag = minLag; lag <= maxLag; lag++) {
    const v = nsdf[lag];
    if (v > 0) {
      if (!inPositive) {
        inPositive = true;
        bestLagInLobe = lag;
        bestValInLobe = v;
      } else if (v > bestValInLobe) {
        bestValInLobe = v;
        bestLagInLobe = lag;
      }
    } else if (inPositive) {
      peaks.push({ lag: bestLagInLobe, val: bestValInLobe });
      inPositive = false;
    }
  }
  if (inPositive && bestLagInLobe > 0) {
    peaks.push({ lag: bestLagInLobe, val: bestValInLobe });
  }

  if (peaks.length === 0) {
    return { freq: null, clarity: 0, rms };
  }

  const globalMax = peaks.reduce((m, p) => Math.max(m, p.val), 0);
  if (globalMax < minClarity) {
    return { freq: null, clarity: Math.max(0, globalMax), rms };
  }

  // Pick the earliest peak that reaches at least 88% of global maximum clarity
  const threshold = globalMax * 0.88;
  const chosen = peaks.find((p) => p.val >= threshold) ?? peaks[0];

  // Parabolic interpolation around chosen.lag for sub-sample frequency precision
  let refinedLag = chosen.lag;
  if (chosen.lag > minLag && chosen.lag < maxLag) {
    const y0 = nsdf[chosen.lag - 1];
    const y1 = nsdf[chosen.lag];
    const y2 = nsdf[chosen.lag + 1];
    const denom = 2 * (y0 - 2 * y1 + y2);
    if (Math.abs(denom) > 1e-9) {
      const shift = (y0 - y2) / denom;
      if (Math.abs(shift) < 1) {
        refinedLag = chosen.lag + shift;
      }
    }
  }

  const freq = sampleRate / refinedLag;
  if (freq < minFreq || freq > maxFreq) {
    return { freq: null, clarity: chosen.val, rms };
  }

  return { freq, clarity: Math.min(1, chosen.val), rms };
}

/**
 * Extracts normalized harmonic amplitudes (1×f0 .. count×f0) from a linear FFT magnitude spectrum.
 * Searches a ±3.5% frequency window around each harmonic to accommodate slight inharmonicity,
 * uses quadratic peak refinement, and normalizes the strongest harmonic to 1.0.
 */
export function extractHarmonicsFromFft(
  linearMagnitudes: Float32Array,
  sampleRate: number,
  fftSize: number,
  f0: number,
  count = MAX_HARMONICS
): number[] {
  const result = new Array<number>(count).fill(0);
  if (f0 <= 0 || sampleRate <= 0 || fftSize <= 0) return result;

  const binHz = sampleRate / fftSize;
  const maxBin = linearMagnitudes.length - 1;
  const nyquist = sampleRate / 2;

  let maxMag = 0;

  for (let k = 1; k <= count; k++) {
    const targetHz = f0 * k;
    if (targetHz >= nyquist * 0.96) {
      result[k - 1] = 0;
      continue;
    }

    const toleranceHz = Math.max(binHz * 1.5, targetHz * 0.035);
    const lowBin = Math.max(1, Math.floor((targetHz - toleranceHz) / binHz));
    const highBin = Math.min(maxBin - 1, Math.ceil((targetHz + toleranceHz) / binHz));

    let peakBin = lowBin;
    let peakVal = 0;
    for (let b = lowBin; b <= highBin; b++) {
      if (linearMagnitudes[b] > peakVal) {
        peakVal = linearMagnitudes[b];
        peakBin = b;
      }
    }

    // Quadratic interpolation of peak height across neighboring bins
    if (peakBin > 0 && peakBin < maxBin) {
      const y0 = linearMagnitudes[peakBin - 1];
      const y1 = linearMagnitudes[peakBin];
      const y2 = linearMagnitudes[peakBin + 1];
      const denom = y0 - 2 * y1 + y2;
      if (denom < -1e-9) {
        const delta = 0.5 * (y0 - y2) / denom;
        if (Math.abs(delta) <= 1) {
          peakVal = Math.max(peakVal, y1 - 0.25 * (y0 - y2) * delta);
        }
      }
    }

    result[k - 1] = peakVal;
    if (peakVal > maxMag) maxMag = peakVal;
  }

  if (maxMag <= 1e-9) return new Array<number>(count).fill(0);

  for (let i = 0; i < count; i++) {
    const normalized = result[i] / maxMag;
    result[i] = normalized < 0.025 ? 0 : Math.round(normalized * 100) / 100;
  }

  return result;
}

/**
 * Converts AnalyserNode.getFloatFrequencyData (in dBFS) to linear magnitudes.
 */
export function dbToLinearMagnitudes(dbSpectrum: Float32Array): Float32Array {
  const out = new Float32Array(dbSpectrum.length);
  for (let i = 0; i < dbSpectrum.length; i++) {
    const db = dbSpectrum[i];
    out[i] = Number.isFinite(db) && db > -110 ? Math.pow(10, db / 20) : 0;
  }
  return out;
}

/**
 * Averages multiple captured harmonic frames and re-normalizes peak harmonic to 1.0,
 * rejecting low noise-floor artifacts (< 3%).
 */
export function averageHarmonicFrames(frames: readonly (readonly number[])[], count = MAX_HARMONICS): number[] {
  if (frames.length === 0) return new Array<number>(count).fill(0);
  const avg = new Array<number>(count).fill(0);
  for (const frame of frames) {
    for (let i = 0; i < count; i++) {
      avg[i] += frame[i] ?? 0;
    }
  }
  let peak = 0;
  for (let i = 0; i < count; i++) {
    avg[i] /= frames.length;
    if (avg[i] > peak) peak = avg[i];
  }
  if (peak <= 1e-6) return new Array<number>(count).fill(0);

  return avg.map((v) => {
    const norm = v / peak;
    return norm < 0.03 ? 0 : Math.round(norm * 100) / 100;
  });
}
