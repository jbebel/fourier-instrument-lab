import { useEffect, useState } from 'react';
import type { AdsrParams } from '../data/presets';
import type { NoteTriggerPulse } from '../state/useLabState';

interface AdsrVisualizerProps {
  adsr: AdsrParams;
  useEnvelope: boolean;
  voiceColorVar: string;
  triggerPulse: NoteTriggerPulse | null;
  blockId: number;
  onChangeAdsr: (partial: Partial<AdsrParams>) => void;
}

export function AdsrVisualizer({
  adsr,
  useEnvelope,
  voiceColorVar,
  triggerPulse,
  blockId,
  onChangeAdsr
}: AdsrVisualizerProps) {
  const [editing, setEditing] = useState(false);
  const [playheadProgress, setPlayheadProgress] = useState<number | null>(null);

  const effective: AdsrParams = useEnvelope
    ? adsr
    : { attack: 0.015, decay: 0.02, sustain: 0.95, release: 0.12 };

  // Animate playhead across the ADSR curve when a note is triggered
  useEffect(() => {
    if (!triggerPulse) return;
    if (triggerPulse.blockId !== 'all' && triggerPulse.blockId !== blockId) return;

    const totalMs = (triggerPulse.durationSec + effective.release) * 1000;
    let rafId = 0;

    const tick = () => {
      const elapsed = performance.now() - triggerPulse.timestamp;
      if (elapsed >= totalMs) {
        setPlayheadProgress(null);
        return;
      }
      setPlayheadProgress(Math.max(0, Math.min(1, elapsed / totalMs)));
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [triggerPulse, blockId, effective.release]);

  // SVG layout coordinates (viewBox 0 0 260 116)
  const padL = 12;
  const padR = 12;
  const padT = 14;
  const padB = 22;
  const plotW = 260 - padL - padR;
  const plotH = 116 - padT - padB;
  const baseY = padT + plotH;

  // Normalize time proportions nicely so fast attacks (5ms) still read clearly visually
  const holdDisplay = 0.45;
  const totalT = Math.max(0.5, effective.attack + effective.decay + holdDisplay + effective.release);
  const x0 = padL;
  const xA = x0 + (effective.attack / totalT) * plotW;
  const xD = xA + (effective.decay / totalT) * plotW;
  const xS = xD + (holdDisplay / totalT) * plotW;
  const xR = padL + plotW;

  const yPeak = padT;
  const ySustain = baseY - effective.sustain * plotH;

  const linePath = `M ${x0} ${baseY} L ${xA} ${yPeak} L ${xD} ${ySustain} L ${xS} ${ySustain} L ${xR} ${baseY}`;
  const areaPath = `${linePath} L ${x0} ${baseY} Z`;

  const playheadX = playheadProgress !== null ? x0 + playheadProgress * plotW : null;

  return (
    <div className="panel stage-card">
      <div className="stage-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <h2 className="stage-title">ADSR Envelope</h2>
          {!useEnvelope && (
            <span className="subtle-text" style={{ fontSize: '0.74rem' }}>
              (Flat static organ)
            </span>
          )}
        </div>
        <button
          id="btn-toggle-adsr-editor"
          type="button"
          className={`btn btn-sm ${editing ? 'btn-active-soft' : ''}`}
          onClick={() => setEditing((v) => !v)}
          disabled={!useEnvelope}
          title={useEnvelope ? 'Tweak Attack, Decay, Sustain, Release' : 'Enable Instrument ADSR Envelope to edit'}
        >
          {editing ? 'Done' : 'Edit ADSR'}
        </button>
      </div>

      <div className="adsr-svg-wrap">
        <svg viewBox="0 0 260 116" width="100%" height="100%" role="img" aria-label="ADSR envelope curve">
          {/* Horizontal guides */}
          <line x1={padL} y1={baseY} x2={xR} y2={baseY} stroke="var(--border-strong)" strokeWidth="1" />
          <line
            x1={padL}
            y1={yPeak}
            x2={xR}
            y2={yPeak}
            stroke="var(--border-subtle)"
            strokeWidth="1"
            strokeDasharray="3 3"
          />

          {/* Phase dividers */}
          {[xA, xD, xS].map((x, idx) => (
            <line
              key={idx}
              x1={x}
              y1={padT}
              x2={x}
              y2={baseY}
              stroke="var(--border-subtle)"
              strokeWidth="1"
              strokeDasharray="2 3"
            />
          ))}

          {/* Filled curve */}
          <path d={areaPath} fill={`var(${voiceColorVar})`} fillOpacity="0.18" />
          <path
            d={linePath}
            fill="none"
            stroke={`var(${voiceColorVar})`}
            strokeWidth="2.6"
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {/* Anchor vertices */}
          <circle cx={xA} cy={yPeak} r="3.5" fill="var(--bg-surface)" stroke={`var(${voiceColorVar})`} strokeWidth="2" />
          <circle cx={xD} cy={ySustain} r="3.5" fill="var(--bg-surface)" stroke={`var(${voiceColorVar})`} strokeWidth="2" />
          <circle cx={xS} cy={ySustain} r="3.5" fill="var(--bg-surface)" stroke={`var(${voiceColorVar})`} strokeWidth="2" />

          {/* Live animated playhead */}
          {playheadX !== null && (
            <line
              x1={playheadX}
              y1={padT - 4}
              x2={playheadX}
              y2={baseY + 2}
              stroke="var(--accent-primary)"
              strokeWidth="2"
            />
          )}

          {/* Phase labels */}
          <text x={(x0 + xA) / 2} y={110} textAnchor="middle" fill="var(--text-muted)" fontSize="11" fontFamily="monospace">
            A
          </text>
          <text x={(xA + xD) / 2} y={110} textAnchor="middle" fill="var(--text-muted)" fontSize="11" fontFamily="monospace">
            D
          </text>
          <text x={(xD + xS) / 2} y={110} textAnchor="middle" fill="var(--text-muted)" fontSize="11" fontFamily="monospace">
            S
          </text>
          <text x={(xS + xR) / 2} y={110} textAnchor="middle" fill="var(--text-muted)" fontSize="11" fontFamily="monospace">
            R
          </text>
        </svg>
      </div>

      <div className="adsr-meta-row mono">
        <div className="adsr-pill">
          <div className="subtle-text">Atk</div>
          <div>{Math.round(effective.attack * 1000)}ms</div>
        </div>
        <div className="adsr-pill">
          <div className="subtle-text">Dec</div>
          <div>{Math.round(effective.decay * 1000)}ms</div>
        </div>
        <div className="adsr-pill">
          <div className="subtle-text">Sus</div>
          <div>{Math.round(effective.sustain * 100)}%</div>
        </div>
        <div className="adsr-pill">
          <div className="subtle-text">Rel</div>
          <div>{Math.round(effective.release * 1000)}ms</div>
        </div>
      </div>

      {editing && useEnvelope && (
        <div className="adsr-editor-grid">
          <label className="adsr-slider-item">
            <span className="adsr-slider-head">
              <span>Attack</span>
              <span className="mono">{Math.round(adsr.attack * 1000)} ms</span>
            </span>
            <input
              type="range"
              min={5}
              max={450}
              value={Math.round(adsr.attack * 1000)}
              className="range-input"
              onChange={(e) => onChangeAdsr({ attack: Number(e.target.value) / 1000 })}
            />
          </label>

          <label className="adsr-slider-item">
            <span className="adsr-slider-head">
              <span>Decay</span>
              <span className="mono">{Math.round(adsr.decay * 1000)} ms</span>
            </span>
            <input
              type="range"
              min={20}
              max={950}
              value={Math.round(adsr.decay * 1000)}
              className="range-input"
              onChange={(e) => onChangeAdsr({ decay: Number(e.target.value) / 1000 })}
            />
          </label>

          <label className="adsr-slider-item">
            <span className="adsr-slider-head">
              <span>Sustain</span>
              <span className="mono">{Math.round(adsr.sustain * 100)}%</span>
            </span>
            <input
              type="range"
              min={8}
              max={100}
              value={Math.round(adsr.sustain * 100)}
              className="range-input"
              onChange={(e) => onChangeAdsr({ sustain: Number(e.target.value) / 100 })}
            />
          </label>

          <label className="adsr-slider-item">
            <span className="adsr-slider-head">
              <span>Release</span>
              <span className="mono">{Math.round(adsr.release * 1000)} ms</span>
            </span>
            <input
              type="range"
              min={50}
              max={850}
              value={Math.round(adsr.release * 1000)}
              className="range-input"
              onChange={(e) => onChangeAdsr({ release: Number(e.target.value) / 1000 })}
            />
          </label>
        </div>
      )}
    </div>
  );
}
