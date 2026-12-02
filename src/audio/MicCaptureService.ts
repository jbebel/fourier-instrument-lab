import { freqToNearestNote, MAX_HARMONICS, type NearestNoteMatch } from '../data/notes';
import {
  averageHarmonicFrames,
  dbToLinearMagnitudes,
  detectPitchAutocorrelation,
  extractHarmonicsFromFft
} from './dsp';

export interface MicAnalysisFrame {
  rms: number;
  clarity: number;
  freq: number | null;
  note: NearestNoteMatch | null;
  liveHarmonics: number[];
  isCapturing: boolean;
  captureProgress: number; // 0..1
  capturedFramesCount: number;
}

export interface MicCaptureResult {
  harmonics: number[];
  medianFreq: number;
  note: NearestNoteMatch;
  framesUsed: number;
}

export class MicCaptureService {
  private ctx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private rafId: number | null = null;

  private timeBuf: Float32Array<ArrayBuffer> = new Float32Array(2048);
  private freqDbBuf: Float32Array<ArrayBuffer> = new Float32Array(4096);

  private isCapturing = false;
  private captureStartMs = 0;
  private captureDurationMs = 1200;
  private capturedHarmonics: number[][] = [];
  private capturedFreqs: number[] = [];
  private onFrameCb: ((frame: MicAnalysisFrame) => void) | null = null;
  private onCaptureDoneCb: ((result: MicCaptureResult | null) => void) | null = null;

  public async start(onFrame: (frame: MicAnalysisFrame) => void): Promise<void> {
    this.stop();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Microphone access is not supported in this browser or requires HTTPS / localhost.');
    }

    // Disable browser voice-call DSP so real musical overtones are preserved accurately
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false
      }
    });

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AudioCtx();
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    this.source = this.ctx.createMediaStreamSource(this.stream);
    this.analyser = this.ctx.createAnalyser();
    // 8192-point FFT gives ~5.4 Hz bin resolution at 44.1 kHz for clean harmonic separation
    this.analyser.fftSize = 8192;
    this.analyser.smoothingTimeConstant = 0.6;

    this.source.connect(this.analyser);

    this.timeBuf = new Float32Array(new ArrayBuffer(2048 * 4));
    this.freqDbBuf = new Float32Array(new ArrayBuffer(this.analyser.frequencyBinCount * 4));
    this.onFrameCb = onFrame;

    this.loop();
  }

  public beginCapture(
    durationMs: number,
    onDone: (result: MicCaptureResult | null) => void
  ): void {
    this.isCapturing = true;
    this.captureStartMs = performance.now();
    this.captureDurationMs = durationMs;
    this.capturedHarmonics = [];
    this.capturedFreqs = [];
    this.onCaptureDoneCb = onDone;
  }

  public cancelCapture(): void {
    this.isCapturing = false;
    this.capturedHarmonics = [];
    this.capturedFreqs = [];
    this.onCaptureDoneCb = null;
  }

  public stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.isCapturing = false;
    this.onFrameCb = null;
    this.onCaptureDoneCb = null;

    if (this.source) {
      try {
        this.source.disconnect();
      } catch {
        // ignore
      }
      this.source = null;
    }
    if (this.analyser) {
      try {
        this.analyser.disconnect();
      } catch {
        // ignore
      }
      this.analyser = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }

  private loop = (): void => {
    if (!this.analyser || !this.ctx) return;

    // Grab recent 2048 time-domain samples for low-latency autocorrelation pitch detection
    const fullTime = new Float32Array(this.analyser.fftSize);
    this.analyser.getFloatTimeDomainData(fullTime);
    const sliceOffset = fullTime.length - this.timeBuf.length;
    this.timeBuf.set(fullTime.subarray(sliceOffset));

    const pitch = detectPitchAutocorrelation(this.timeBuf, this.ctx.sampleRate);
    let liveHarmonics = new Array<number>(MAX_HARMONICS).fill(0);
    let note: NearestNoteMatch | null = null;

    if (pitch.freq !== null) {
      note = freqToNearestNote(pitch.freq);
      this.analyser.getFloatFrequencyData(this.freqDbBuf);
      const linear = dbToLinearMagnitudes(this.freqDbBuf);
      liveHarmonics = extractHarmonicsFromFft(
        linear,
        this.ctx.sampleRate,
        this.analyser.fftSize,
        pitch.freq,
        MAX_HARMONICS
      );
    }

    let captureProgress = 0;
    if (this.isCapturing) {
      const elapsed = performance.now() - this.captureStartMs;
      captureProgress = Math.min(1, elapsed / this.captureDurationMs);

      if (pitch.freq !== null && pitch.clarity >= 0.78 && liveHarmonics.some((v) => v > 0.1)) {
        this.capturedFreqs.push(pitch.freq);
        this.capturedHarmonics.push(liveHarmonics);
      }

      if (elapsed >= this.captureDurationMs) {
        this.isCapturing = false;
        const doneCb = this.onCaptureDoneCb;
        this.onCaptureDoneCb = null;

        if (this.capturedHarmonics.length >= 3 && this.capturedFreqs.length >= 3) {
          const sortedFreqs = [...this.capturedFreqs].sort((a, b) => a - b);
          const medianFreq = sortedFreqs[Math.floor(sortedFreqs.length / 2)];
          const averaged = averageHarmonicFrames(this.capturedHarmonics, MAX_HARMONICS);
          doneCb?.({
            harmonics: averaged,
            medianFreq,
            note: freqToNearestNote(medianFreq),
            framesUsed: this.capturedHarmonics.length
          });
        } else {
          doneCb?.(null);
        }
      }
    }

    this.onFrameCb?.({
      rms: pitch.rms,
      clarity: pitch.clarity,
      freq: pitch.freq,
      note,
      liveHarmonics,
      isCapturing: this.isCapturing,
      captureProgress,
      capturedFramesCount: this.capturedHarmonics.length
    });

    this.rafId = requestAnimationFrame(this.loop);
  };
}
