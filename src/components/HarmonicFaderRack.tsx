import { useEffect, useRef } from 'react';
import { formatHz, HARMONIC_INTERVALS, MAX_HARMONICS } from '../data/notes';

interface HarmonicFaderRackProps {
  harmonics: readonly number[];
  fundamentalFreq: number;
  harmonicCount: 5 | 12;
  voiceColorVar: string;
  masked: boolean;
  onChangeHarmonic: (index: number, value: number) => void;
}

export function HarmonicFaderRack({
  harmonics,
  fundamentalFreq,
  harmonicCount,
  voiceColorVar,
  masked,
  onChangeHarmonic
}: HarmonicFaderRackProps) {
  const rackRef = useRef<HTMLDivElement | null>(null);
  const drawingRef = useRef(false);
  const onChangeRef = useRef(onChangeHarmonic);
  onChangeRef.current = onChangeHarmonic;

  useEffect(() => {
    const updateFromPoint = (clientX: number, clientY: number, explicitTrack?: HTMLElement | null) => {
      const rack = rackRef.current;
      if (!rack) return;
      let track = explicitTrack ?? null;
      if (!track) {
        const el = document.elementFromPoint(clientX, clientY);
        track = el?.closest?.('[data-harmonic-track]') as HTMLElement | null;
      }
      if (!track || !rack.contains(track)) return;
      const idx = Number(track.dataset.harmonicTrack);
      const rect = track.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
      const snapped = ratio < 0.025 ? 0 : Math.round(ratio * 100) / 100;
      onChangeRef.current(idx, snapped);
    };

    const onMove = (e: PointerEvent) => {
      if (!drawingRef.current) return;
      updateFromPoint(e.clientX, e.clientY);
    };

    const onUp = () => {
      drawingRef.current = false;
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, []);

  if (masked) {
    return (
      <div className="fader-rack-masked">
        <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>Harmonic Sliders Hidden (Ear-Only Challenge)</div>
        <div className="muted" style={{ fontSize: '0.82rem' }}>
          Listen carefully to the tone &amp; envelope, or switch the Mystery Quiz banner to &ldquo;Show Harmonic Clues.&rdquo;
        </div>
      </div>
    );
  }

  return (
    <div
      ref={rackRef}
      className="fader-rack"
      onPointerDown={(e) => {
        const target = (e.target as HTMLElement).closest('[data-harmonic-track]') as HTMLElement | null;
        if (!target) return;
        e.preventDefault();
        drawingRef.current = true;
        const idx = Number(target.dataset.harmonicTrack);
        const rect = target.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
        const snapped = ratio < 0.025 ? 0 : Math.round(ratio * 100) / 100;
        onChangeHarmonic(idx, snapped);
      }}
    >
      {Array.from({ length: MAX_HARMONICS }, (_, k) => {
        const val = harmonics[k] ?? 0;
        const pct = Math.round(val * 100);
        const inactive = k >= harmonicCount;
        const freqText = `${formatHz(fundamentalFreq * (k + 1))} Hz`;

        return (
          <div
            key={k}
            className={`fader-col ${inactive ? 'is-inactive' : ''}`}
            title={inactive ? 'Muted in 5-harmonic mode — switch to 12 to hear' : `Harmonic ${k + 1} (${freqText})`}
          >
            <span className="fader-val mono">{pct}%</span>
            <div
              data-harmonic-track={k}
              role="slider"
              tabIndex={0}
              aria-label={`Harmonic ${k + 1} amplitude`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={pct}
              className="fader-track"
              onKeyDown={(e) => {
                let delta = 0;
                if (e.key === 'ArrowUp' || e.key === 'ArrowRight') delta = 0.05;
                else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') delta = -0.05;
                else return;
                e.preventDefault();
                const next = Math.max(0, Math.min(1, Math.round((val + delta) * 100) / 100));
                onChangeHarmonic(k, next);
              }}
            >
              <div
                className="fader-fill"
                style={{ height: `${pct}%`, backgroundColor: `var(${voiceColorVar})` }}
              />
              <div className="fader-thumb" style={{ bottom: `calc(${pct}% - 5.5px)` }} />
            </div>
            <span className="fader-mult mono">{k + 1}×</span>
            <span className="fader-interval">{HARMONIC_INTERVALS[k]}</span>
            <span className="fader-hz mono hide-in-presenter">{freqText}</span>
          </div>
        );
      })}
    </div>
  );
}
