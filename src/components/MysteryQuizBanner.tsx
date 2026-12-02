import { PRESET_MAP } from '../data/presets';
import type { MysteryQuizState } from '../state/useLabState';

interface MysteryQuizBannerProps {
  mystery: MysteryQuizState;
  onReveal: () => void;
  onNext: () => void;
  onToggleHideSliders: (hide: boolean) => void;
  onPlayNote: () => void;
  onExit: () => void;
}

export function MysteryQuizBanner({
  mystery,
  onReveal,
  onNext,
  onToggleHideSliders,
  onPlayNote,
  onExit
}: MysteryQuizBannerProps) {
  if (!mystery.active) return null;
  const answerPreset = mystery.targetPresetId ? PRESET_MAP[mystery.targetPresetId] : null;

  return (
    <section className="mystery-banner" aria-label="Mystery Instrument Guessing Game">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div className="mystery-title">
          <span>Mystery Instrument Quiz — Round {mystery.round}</span>
        </div>
        {mystery.revealed && answerPreset ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: 8 }}>
            <span className="mystery-reveal-answer">It’s the {answerPreset.name}!</span>
            <span className="muted" style={{ fontSize: '0.84rem' }}>
              {answerPreset.acousticInsight}
            </span>
          </div>
        ) : (
          <div className="muted" style={{ fontSize: '0.84rem' }}>
            Play the note and let the room guess the instrument from its tone color{mystery.hideSliders ? '.' : ' and overtone bars!'}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <div className="segmented" role="group" aria-label="Quiz clue visibility">
          <button
            type="button"
            className={`segmented-btn ${!mystery.hideSliders ? 'is-active' : ''}`}
            onClick={() => onToggleHideSliders(false)}
          >
            Show Harmonic Clues
          </button>
          <button
            type="button"
            className={`segmented-btn ${mystery.hideSliders ? 'is-active' : ''}`}
            onClick={() => onToggleHideSliders(true)}
          >
            Ear Only
          </button>
        </div>

        <button type="button" className="btn btn-sm" onClick={onPlayNote}>
          ♪ Play Mystery Note
        </button>

        {!mystery.revealed ? (
          <button id="btn-mystery-reveal" type="button" className="btn btn-sm btn-primary" onClick={onReveal}>
            Reveal Instrument
          </button>
        ) : (
          <button id="btn-mystery-next" type="button" className="btn btn-sm btn-teal" onClick={onNext}>
            Next Mystery →
          </button>
        )}

        <button type="button" className="btn btn-sm" onClick={onExit}>
          Exit
        </button>
      </div>
    </section>
  );
}
