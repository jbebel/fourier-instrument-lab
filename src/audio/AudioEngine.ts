import { MAX_HARMONICS } from '../data/notes';
import type { AdsrParams } from '../data/presets';
import { computeRmsGainScale } from './dsp';

export interface VoiceConfig {
  id: number;
  freq: number;
  harmonics: readonly number[];
  signs?: readonly number[];
  phaseOffsets?: readonly number[];
  adsr: AdsrParams;
  volume: number;
  audible: boolean;
}

interface VoiceNodes {
  osc: OscillatorNode;
  envGain: GainNode;
  volGain: GainNode;
  freq: number;
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private analyser: AnalyserNode | null = null;
  private voices = new Map<number, VoiceNodes>();

  private masterVolume = 0.75;
  private harmonicCount = MAX_HARMONICS;
  private useEnvelope = true;
  private sustaining = false;
  private micMuted = false;

  public ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.micMuted ? 0 : this.masterVolume;

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -12;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 8;
      this.compressor.attack.value = 0.003;
      this.compressor.release.value = 0.15;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.75;

      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  public setMasterVolume(vol: number): void {
    this.masterVolume = Math.max(0, Math.min(1, vol));
    if (this.ctx && this.masterGain) {
      const target = this.micMuted ? 0 : this.masterVolume;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.015);
    }
  }

  public setMicMuted(muted: boolean): void {
    this.micMuted = muted;
    if (muted && this.sustaining) {
      this.stopAll();
    }
    if (this.ctx && this.masterGain) {
      const target = this.micMuted ? 0 : this.masterVolume;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.012);
    }
  }

  public setGlobalOptions(options: { harmonicCount: number; useEnvelope: boolean }): void {
    this.harmonicCount = options.harmonicCount;
    this.useEnvelope = options.useEnvelope;
  }

  private buildPeriodicWave(
    ctx: AudioContext,
    harmonics: readonly number[],
    signs?: readonly number[],
    phaseOffsets?: readonly number[]
  ): PeriodicWave {
    const real = new Float32Array(MAX_HARMONICS + 1);
    const imag = new Float32Array(MAX_HARMONICS + 1);
    const norm = computeRmsGainScale(harmonics, this.harmonicCount);

    for (let k = 1; k <= MAX_HARMONICS; k++) {
      if (k > this.harmonicCount) continue;
      const amp = (harmonics[k - 1] ?? 0) * (signs?.[k - 1] ?? 1) * norm;
      const phi = phaseOffsets?.[k - 1] ?? 0;
      // sin(w*t + phi) = sin(phi)*cos(w*t) + cos(phi)*sin(w*t)
      real[k] = amp * Math.sin(phi);
      imag[k] = amp * Math.cos(phi);
    }

    return ctx.createPeriodicWave(real, imag, { disableNormalization: true });
  }

  private ensureVoice(config: VoiceConfig, mixScale: number): VoiceNodes {
    const ctx = this.ensureContext();
    const existing = this.voices.get(config.id);
    if (existing) return existing;

    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(config.freq, ctx.currentTime);
    osc.setPeriodicWave(this.buildPeriodicWave(ctx, config.harmonics, config.signs, config.phaseOffsets));

    const envGain = ctx.createGain();
    envGain.gain.setValueAtTime(0, ctx.currentTime);

    const volGain = ctx.createGain();
    volGain.gain.setValueAtTime(config.audible ? config.volume * mixScale : 0, ctx.currentTime);

    osc.connect(envGain);
    envGain.connect(volGain);
    volGain.connect(this.masterGain!);
    osc.start(ctx.currentTime);

    const entry: VoiceNodes = { osc, envGain, volGain, freq: config.freq };
    this.voices.set(config.id, entry);
    return entry;
  }

  public syncVoices(configs: readonly VoiceConfig[]): void {
    const activeIds = new Set(configs.map((c) => c.id));
    for (const id of this.voices.keys()) {
      if (!activeIds.has(id)) {
        this.destroyVoice(id);
      }
    }

    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const audibleCount = Math.max(1, configs.filter((c) => c.audible).length);
    const mixScale = 1 / Math.sqrt(audibleCount);

    for (const config of configs) {
      const entry = this.voices.get(config.id);
      if (!entry) {
        if (this.sustaining) {
          const created = this.ensureVoice(config, mixScale);
          created.envGain.gain.setTargetAtTime(1.0, now, 0.025);
        }
        continue;
      }

      if (Math.abs(entry.freq - config.freq) > 0.01) {
        entry.osc.frequency.setTargetAtTime(config.freq, now, 0.01);
        entry.freq = config.freq;
      }

      entry.osc.setPeriodicWave(
        this.buildPeriodicWave(this.ctx, config.harmonics, config.signs, config.phaseOffsets)
      );

      const targetVol = config.audible ? config.volume * mixScale : 0;
      entry.volGain.gain.setTargetAtTime(targetVol, now, 0.016);
    }
  }

  public setSustaining(active: boolean, configs: readonly VoiceConfig[]): void {
    this.sustaining = active;
    if (active) {
      if (this.micMuted) return;
      const ctx = this.ensureContext();
      const now = ctx.currentTime;
      const audibleCount = Math.max(1, configs.filter((c) => c.audible).length);
      const mixScale = 1 / Math.sqrt(audibleCount);

      for (const config of configs) {
        const entry = this.ensureVoice(config, mixScale);
        entry.osc.frequency.setTargetAtTime(config.freq, now, 0.01);
        entry.freq = config.freq;
        entry.osc.setPeriodicWave(
          this.buildPeriodicWave(ctx, config.harmonics, config.signs, config.phaseOffsets)
        );
        entry.volGain.gain.setTargetAtTime(config.audible ? config.volume * mixScale : 0, now, 0.015);
        entry.envGain.gain.cancelScheduledValues(now);
        entry.envGain.gain.setValueAtTime(entry.envGain.gain.value, now);
        entry.envGain.gain.linearRampToValueAtTime(1.0, now + 0.045);
      }
    } else {
      this.stopAll();
    }
  }

  public stopAll(): void {
    this.sustaining = false;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const entry of this.voices.values()) {
      entry.envGain.gain.cancelScheduledValues(now);
      entry.envGain.gain.setTargetAtTime(0, now, 0.035);
    }
  }

  public triggerVoiceNote(
    config: VoiceConfig,
    allConfigs: readonly VoiceConfig[],
    options?: { freqOverride?: number; durationSec?: number }
  ): void {
    if (this.micMuted) return;
    const ctx = this.ensureContext();
    if (this.sustaining) {
      this.stopAll();
    }

    const audibleCount = Math.max(1, allConfigs.filter((c) => c.audible).length);
    const mixScale = 1 / Math.sqrt(audibleCount);
    const entry = this.ensureVoice(config, mixScale);
    const now = ctx.currentTime;

    const targetFreq = options?.freqOverride ?? config.freq;
    entry.osc.frequency.setTargetAtTime(targetFreq, now, 0.008);
    entry.freq = targetFreq;
    entry.osc.setPeriodicWave(
      this.buildPeriodicWave(ctx, config.harmonics, config.signs, config.phaseOffsets)
    );
    entry.volGain.gain.setTargetAtTime(config.volume * mixScale, now, 0.01);

    const env: AdsrParams = this.useEnvelope
      ? config.adsr
      : { attack: 0.015, decay: 0.02, sustain: 0.95, release: 0.12 };

    const durationSec = options?.durationSec ?? 1.15;
    const sustainLevel = Math.max(0.01, env.sustain);
    const g = entry.envGain.gain;

    g.cancelScheduledValues(now);
    g.setValueAtTime(Math.max(0.0001, g.value), now);
    g.linearRampToValueAtTime(1.0, now + Math.max(0.004, env.attack));
    g.exponentialRampToValueAtTime(sustainLevel, now + Math.max(0.004, env.attack) + Math.max(0.015, env.decay));

    const holdEnd = now + Math.max(durationSec, env.attack + env.decay + 0.08);
    g.setValueAtTime(sustainLevel, holdEnd);
    g.exponentialRampToValueAtTime(0.0001, holdEnd + Math.max(0.04, env.release));
    g.setValueAtTime(0, holdEnd + Math.max(0.04, env.release) + 0.015);
  }

  public triggerChord(configs: readonly VoiceConfig[], durationSec = 1.25): void {
    if (this.micMuted) return;
    this.ensureContext();
    if (this.sustaining) {
      this.stopAll();
    }
    for (const config of configs) {
      if (config.audible) {
        this.triggerVoiceNote(config, configs, { durationSec });
      }
    }
  }

  private destroyVoice(id: number): void {
    const entry = this.voices.get(id);
    if (!entry || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      entry.envGain.gain.cancelScheduledValues(now);
      entry.envGain.gain.setTargetAtTime(0, now, 0.015);
      window.setTimeout(() => {
        try {
          entry.osc.stop();
          entry.osc.disconnect();
          entry.envGain.disconnect();
          entry.volGain.disconnect();
        } catch {
          // ignore cleanup errors on already-stopped nodes
        }
      }, 90);
    } catch {
      // ignore
    }
    this.voices.delete(id);
  }
}

export const audioEngine = new AudioEngine();
