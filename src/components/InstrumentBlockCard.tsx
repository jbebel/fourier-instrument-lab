import { ALL_NOTES, getNoteByMidi } from '../data/notes';
import { PRESET_MAP, PRESETS } from '../data/presets';
import type { InstrumentBlock } from '../state/useLabState';
import { HarmonicFaderRack } from './HarmonicFaderRack';

interface InstrumentBlockCardProps {
  block: InstrumentBlock;
  index: number;
  isSelected: boolean;
  canRemove: boolean;
  harmonicCount: 5 | 12;
  micListening: boolean;
  mysteryMasked: boolean;
  hideSliders: boolean;
  onSelect: () => void;
  onChangeNote: (midi: number) => void;
  onSelectPreset: (presetId: string) => void;
  onChangeHarmonic: (harmonicIndex: number, value: number) => void;
  onTestNote: (freqOverride?: number) => void;
  onToggleKeyboard: () => void;
  onToggleMute: () => void;
  onToggleSolo: () => void;
  onChangeVolume: (vol: number) => void;
  onRemove: () => void;
}

const ACOUSTIC_PRESETS = PRESETS.filter((p) => p.category === 'acoustic');
const WAVEFORM_PRESETS = PRESETS.filter((p) => p.category === 'waveform');

const WHITE_OFFSETS = [0, 2, 4, 5, 7, 9, 11, 12];
const BLACK_KEYS = [
  { offset: 1, leftPct: 9.2 },
  { offset: 3, leftPct: 21.7 },
  { offset: 6, leftPct: 46.7 },
  { offset: 8, leftPct: 59.2 },
  { offset: 10, leftPct: 71.7 }
];

export function InstrumentBlockCard({
  block,
  index,
  isSelected,
  canRemove,
  harmonicCount,
  micListening,
  mysteryMasked,
  hideSliders,
  onSelect,
  onChangeNote,
  onSelectPreset,
  onChangeHarmonic,
  onTestNote,
  onToggleKeyboard,
  onToggleMute,
  onToggleSolo,
  onChangeVolume,
  onRemove
}: InstrumentBlockCardProps) {
  const voiceColorVar = `--voice-${block.colorIndex % 6}`;
  const currentPreset = PRESET_MAP[block.presetId];

  const baseOctave = Math.max(2, Math.min(5, Math.floor(block.midi / 12) - 1));
  const cMidi = (baseOctave + 1) * 12;

  const insightText = mysteryMasked
    ? 'Mystery Instrument active — listen to the sound and inspect the waveform before revealing!'
    : block.presetId === 'mic-captured'
      ? `Captured directly from your microphone (${block.customLabel ?? 'Live Audio'}). Toggle 5 vs. 12 harmonics or tweak any slider to sculpt your live recording!`
      : currentPreset?.acousticInsight ??
        'Custom harmonic recipe — drag across any sliders to draw your own overtone spectrum.';

  return (
    <article
      className={`panel ${isSelected ? 'panel-selected' : ''}`}
      onPointerDown={onSelect}
      aria-label={`Instrument block ${index + 1}`}
    >
      {/* Top Identity, Pitch & Mixer Row */}
      <div className="block-header">
        <div className="block-identity">
          <span className="voice-dot" style={{ backgroundColor: `var(${voiceColorVar})` }} />
          <span className="block-name">
            Instrument {index + 1}
            {!mysteryMasked && block.customLabel ? ` — ${block.customLabel}` : ''}
          </span>

          <div className="pitch-controls">
            <button
              type="button"
              className="btn btn-sm mono"
              onClick={() => onChangeNote(block.midi - 12)}
              title="Down 1 octave"
            >
              -Oct
            </button>
            <select
              aria-label={`Instrument ${index + 1} fundamental pitch`}
              className="select-input mono"
              value={block.midi}
              onChange={(e) => onChangeNote(Number(e.target.value))}
            >
              {ALL_NOTES.map((n) => (
                <option key={n.midi} value={n.midi}>
                  {n.name} — {n.freq.toFixed(1)} Hz
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn-sm mono"
              onClick={() => onChangeNote(block.midi + 12)}
              title="Up 1 octave"
            >
              +Oct
            </button>
          </div>
        </div>

        <div className="block-actions">
          <button
            type="button"
            className="btn btn-sm"
            disabled={micListening}
            onClick={() => onTestNote()}
            title="Play a single enveloped note on this instrument"
          >
            ♪ Test
          </button>

          <button
            type="button"
            className={`btn btn-sm ${block.showKeyboard ? 'btn-active-soft' : ''}`}
            onClick={onToggleKeyboard}
          >
            Keys
          </button>

          <button
            type="button"
            className={`btn btn-sm ${block.muted ? 'btn-muted-active' : ''}`}
            onClick={onToggleMute}
            title="Mute this instrument"
            aria-pressed={block.muted}
          >
            M
          </button>

          <button
            type="button"
            className={`btn btn-sm ${block.solo ? 'btn-solo-active' : ''}`}
            onClick={onToggleSolo}
            title="Solo this instrument"
            aria-pressed={block.solo}
          >
            S
          </button>

          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(block.volume * 100)}
            className="range-input"
            style={{ width: 68 }}
            aria-label={`Instrument ${index + 1} volume`}
            onChange={(e) => onChangeVolume(Number(e.target.value) / 100)}
          />

          {canRemove && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={onRemove}
              title="Remove instrument block"
              aria-label={`Remove instrument ${index + 1}`}
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Presets (Hidden while Mystery Quiz is unrevealed) */}
      {!mysteryMasked && (
        <div className="preset-section">
          <div className="preset-row">
            <span className="preset-group-label">Instruments</span>
            {ACOUSTIC_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`preset-chip ${block.presetId === p.id ? 'is-selected' : ''}`}
                onClick={() => onSelectPreset(p.id)}
              >
                {p.name}
              </button>
            ))}
          </div>

          <div className="preset-row">
            <span className="preset-group-label">Waveforms</span>
            {WAVEFORM_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`preset-chip ${block.presetId === p.id ? 'is-selected' : ''}`}
                onClick={() => onSelectPreset(p.id)}
              >
                {p.name}
              </button>
            ))}
            <button
              type="button"
              className="preset-chip"
              style={{ marginLeft: 'auto', borderStyle: 'dashed' }}
              onClick={() => onSelectPreset('sine')}
            >
              Clear Overtones
            </button>
          </div>
        </div>
      )}

      {/* Acoustic Educational Takeaway */}
      <div className="insight-bar" style={{ marginTop: 10 }}>
        {insightText}
      </div>

      {/* 12 Harmonic Sliders */}
      <HarmonicFaderRack
        harmonics={block.harmonics}
        fundamentalFreq={block.freq}
        harmonicCount={harmonicCount}
        voiceColorVar={voiceColorVar}
        masked={mysteryMasked && hideSliders}
        onChangeHarmonic={onChangeHarmonic}
      />

      {/* Collapsible 1-Octave Mini Piano */}
      {block.showKeyboard && (
        <div className="keyboard-wrap">
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem' }} className="muted">
            <span>Click any key to set pitch &amp; hear this instrument</span>
            <span className="mono">Octave {baseOctave}</span>
          </div>
          <div className="piano-row">
            {WHITE_OFFSETS.map((off) => {
              const midi = cMidi + off;
              const note = getNoteByMidi(midi);
              return (
                <button
                  key={midi}
                  type="button"
                  disabled={micListening}
                  className={`piano-white mono ${midi === block.midi ? 'is-active' : ''}`}
                  onClick={() => {
                    onChangeNote(midi);
                    onTestNote(note.freq);
                  }}
                >
                  {note.name}
                </button>
              );
            })}
            {BLACK_KEYS.map((bk) => {
              const midi = cMidi + bk.offset;
              const note = getNoteByMidi(midi);
              return (
                <button
                  key={midi}
                  type="button"
                  disabled={micListening}
                  className={`piano-black ${midi === block.midi ? 'is-active' : ''}`}
                  style={{ left: `${bk.leftPct}%` }}
                  title={note.name}
                  aria-label={note.name}
                  onClick={() => {
                    onChangeNote(midi);
                    onTestNote(note.freq);
                  }}
                />
              );
            })}
          </div>
        </div>
      )}
    </article>
  );
}
