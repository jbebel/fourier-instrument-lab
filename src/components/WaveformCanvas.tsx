import { useEffect, useRef } from 'react';
import { audioEngine, type VoiceConfig } from '../audio/AudioEngine';
import { computeFourierWaveform, computeRmsGainScale } from '../audio/dsp';
import { getNoteByMidi } from '../data/notes';
import { PRESET_MAP } from '../data/presets';
import type { InstrumentBlock, ThemeMode, VizMode } from '../state/useLabState';

interface WaveformCanvasProps {
  selectedBlock: InstrumentBlock;
  selectedIndex: number;
  voiceConfigs: readonly VoiceConfig[];
  harmonicCount: 5 | 12;
  vizMode: VizMode;
  showComponents: boolean;
  phaseOffsets: readonly number[] | null;
  theme: ThemeMode;
  presenterMode: boolean;
  maskPresetName: boolean;
  onSetVizMode: (mode: VizMode) => void;
  onSetShowComponents: (show: boolean) => void;
  onRandomizePhase: () => void;
  onResetPhase: () => void;
}

const VOICE_VARS = [
  '--voice-0',
  '--voice-1',
  '--voice-2',
  '--voice-3',
  '--voice-4',
  '--voice-5'
] as const;

export function WaveformCanvas({
  selectedBlock,
  selectedIndex,
  voiceConfigs,
  harmonicCount,
  vizMode,
  showComponents,
  phaseOffsets,
  theme,
  presenterMode,
  maskPresetName,
  onSetVizMode,
  onSetShowComponents,
  onRandomizePhase,
  onResetPhase
}: WaveformCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scopeBufRef = useRef<Float32Array<ArrayBuffer> | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId: number | null = null;

    const getCssVar = (name: string) =>
      getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#666';

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return { w: 0, h: 0 };
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { w: rect.width, h: rect.height };
    };

    const drawGrid = (w: number, h: number) => {
      const borderCol = getCssVar('--border-strong');
      const mutedCol = getCssVar('--text-muted');
      ctx.clearRect(0, 0, w, h);

      ctx.strokeStyle = borderCol;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();

      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.setLineDash([4, 4]);
      for (const frac of [0.25, 0.75]) {
        ctx.beginPath();
        ctx.moveTo(0, h * frac);
        ctx.lineTo(w, h * frac);
        ctx.stroke();
      }
      ctx.restore();

      ctx.fillStyle = mutedCol;
      ctx.font = '12px monospace';
      ctx.fillText('0', 10, h - 8);
      ctx.fillText(vizMode === 'wave' ? '2 cycles' : 'live scope', w - 74, h - 8);
    };

    const drawSelectedWave = (w: number, h: number) => {
      const samples = Math.max(280, Math.floor(w));
      const cycles = 2;
      const signs = phaseOffsets ? undefined : selectedBlock.signs;
      const { values, peak } = computeFourierWaveform(selectedBlock.harmonics, harmonicCount, {
        samples,
        cycles,
        signs,
        phaseOffsets: phaseOffsets ?? undefined
      });
      const scaleY = (h * 0.39) / Math.max(peak, 1);

      if (showComponents) {
        for (let k = 0; k < harmonicCount; k++) {
          const amp = selectedBlock.harmonics[k];
          if (amp <= 0.005) continue;
          const sign = signs ? (signs[k] ?? 1) : 1;
          const phi = phaseOffsets ? (phaseOffsets[k] ?? 0) : 0;
          ctx.save();
          ctx.strokeStyle = getCssVar(VOICE_VARS[k % VOICE_VARS.length]);
          ctx.globalAlpha = 0.3;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          for (let i = 0; i < samples; i++) {
            const x = (i / (samples - 1)) * w;
            const theta = (i / (samples - 1)) * cycles * Math.PI * 2;
            const y = h / 2 - amp * sign * Math.sin((k + 1) * theta + phi) * scaleY;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
          ctx.restore();
        }
      }

      ctx.save();
      ctx.strokeStyle = getCssVar(VOICE_VARS[selectedBlock.colorIndex % VOICE_VARS.length]);
      ctx.lineWidth = presenterMode ? 3.5 : 2.8;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i < samples; i++) {
        const x = (i / (samples - 1)) * w;
        const y = h / 2 - values[i] * scaleY;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    };

    const drawMixScope = (w: number, h: number) => {
      const analyser = audioEngine.getAnalyser();
      if (!analyser) {
        // Mathematical preview across all audible voices before audio starts
        const samples = Math.max(260, Math.floor(w));
        const active = voiceConfigs.filter((v) => v.audible);
        const timeWindow = 0.015;
        const sum = new Float32Array(samples);
        let peak = 0.001;
        for (let i = 0; i < samples; i++) {
          const t = (i / (samples - 1)) * timeWindow;
          let y = 0;
          for (const v of active) {
            const norm = computeRmsGainScale(v.harmonics, harmonicCount);
            for (let k = 0; k < harmonicCount; k++) {
              const amp = v.harmonics[k] * (v.signs?.[k] ?? 1) * norm * v.volume;
              const phi = v.phaseOffsets?.[k] ?? 0;
              y += amp * Math.sin(2 * Math.PI * v.freq * (k + 1) * t + phi);
            }
          }
          sum[i] = y;
          if (Math.abs(y) > peak) peak = Math.abs(y);
        }
        const scale = (h * 0.39) / Math.max(peak, 0.25);
        ctx.save();
        ctx.strokeStyle = getCssVar('--accent-primary');
        ctx.lineWidth = presenterMode ? 3.2 : 2.6;
        ctx.beginPath();
        for (let i = 0; i < samples; i++) {
          const x = (i / (samples - 1)) * w;
          const y = h / 2 - sum[i] * scale;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
        return;
      }

      if (!scopeBufRef.current || scopeBufRef.current.length !== analyser.fftSize) {
        scopeBufRef.current = new Float32Array(new ArrayBuffer(analyser.fftSize * 4));
      }
      const buf = scopeBufRef.current;
      analyser.getFloatTimeDomainData(buf);

      // Rising zero-crossing trigger stabilizes the oscilloscope wave
      let startIdx = 0;
      const half = Math.floor(buf.length / 2);
      for (let i = 1; i < half; i++) {
        if (buf[i - 1] < 0 && buf[i] >= 0) {
          startIdx = i;
          break;
        }
      }

      const sliceLen = Math.min(720, buf.length - startIdx);
      ctx.save();
      ctx.strokeStyle = getCssVar('--accent-primary');
      ctx.lineWidth = presenterMode ? 3.2 : 2.6;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i < sliceLen; i++) {
        const x = (i / (sliceLen - 1)) * w;
        const sample = Math.max(-1, Math.min(1, buf[startIdx + i] * 1.45));
        const y = h / 2 - sample * (h * 0.42);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    };

    const renderFrame = () => {
      const { w, h } = resize();
      if (w > 0 && h > 0) {
        drawGrid(w, h);
        if (vizMode === 'mix') {
          drawMixScope(w, h);
        } else {
          drawSelectedWave(w, h);
        }
      }
      if (vizMode === 'mix') {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    renderFrame();
    const onResize = () => renderFrame();
    window.addEventListener('resize', onResize);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, [selectedBlock, voiceConfigs, harmonicCount, vizMode, showComponents, phaseOffsets, theme, presenterMode]);

  const note = getNoteByMidi(selectedBlock.midi);
  const presetName = maskPresetName
    ? 'Mystery Instrument ?'
    : selectedBlock.customLabel || PRESET_MAP[selectedBlock.presetId]?.name || 'Custom Blend';
  const audibleCount = voiceConfigs.filter((v) => v.audible).length;

  return (
    <div className="panel stage-card">
      <div className="stage-header">
        <h2 className="stage-title">Waveform &amp; Harmonics</h2>
        <div className="control-cluster" style={{ gap: 8 }}>
          {vizMode === 'wave' && (
            <>
              <label className="checkbox-label" htmlFor="toggle-components" style={{ fontSize: '0.78rem' }}>
                <input
                  id="toggle-components"
                  type="checkbox"
                  checked={showComponents}
                  onChange={(e) => onSetShowComponents(e.target.checked)}
                />
                <span className="muted">Sine components</span>
              </label>
              <button
                id="btn-randomize-phase"
                type="button"
                className={`btn btn-sm ${phaseOffsets ? 'btn-active-soft' : ''}`}
                onClick={onRandomizePhase}
                title="Ohm's Acoustic Law demo: shifts harmonic phases to morph the waveform without changing how it sounds!"
              >
                Randomize Phase
              </button>
              {phaseOffsets && (
                <button id="btn-reset-phase" type="button" className="btn btn-sm" onClick={onResetPhase}>
                  Reset Phase
                </button>
              )}
            </>
          )}

          <div className="segmented" role="group" aria-label="Visualizer mode">
            <button
              id="btn-viz-wave"
              type="button"
              className={`segmented-btn ${vizMode === 'wave' ? 'is-active' : ''}`}
              onClick={() => onSetVizMode('wave')}
            >
              Selected Wave
            </button>
            <button
              id="btn-viz-mix"
              type="button"
              className={`segmented-btn ${vizMode === 'mix' ? 'is-active' : ''}`}
              onClick={() => onSetVizMode('mix')}
            >
              Live Mix Scope
            </button>
          </div>
        </div>
      </div>

      <div className="canvas-frame">
        <canvas ref={canvasRef} aria-label="Fourier waveform visualizer" />
        <div className="canvas-badge mono">
          {vizMode === 'wave'
            ? `Inst ${selectedIndex + 1}: ${presetName} · ${note.name} (${selectedBlock.freq.toFixed(1)} Hz) · ${harmonicCount} harmonics`
            : `Combined Mix · ${audibleCount} active instrument${audibleCount === 1 ? '' : 's'}`}
        </div>
        {phaseOffsets && (
          <div className="phase-badge" title="Wave shape changed, sound stayed the same (Ohm's Acoustic Law)">
            Phase Scrambled
          </div>
        )}
      </div>
    </div>
  );
}
