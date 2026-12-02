import type { ThemeMode } from '../state/useLabState';

interface HeaderBarProps {
  isSustaining: boolean;
  micListening: boolean;
  harmonicCount: 5 | 12;
  useEnvelope: boolean;
  masterVolume: number;
  theme: ThemeMode;
  presenterMode: boolean;
  micPanelOpen: boolean;
  mysteryActive: boolean;
  onToggleSustain: () => void;
  onTriggerAll: () => void;
  onSetHarmonicCount: (count: 5 | 12) => void;
  onSetUseEnvelope: (enabled: boolean) => void;
  onSetMasterVolume: (vol: number) => void;
  onToggleTheme: () => void;
  onTogglePresenter: () => void;
  onToggleMicPanel: () => void;
  onToggleMystery: () => void;
}

export function HeaderBar({
  isSustaining,
  micListening,
  harmonicCount,
  useEnvelope,
  masterVolume,
  theme,
  presenterMode,
  micPanelOpen,
  mysteryActive,
  onToggleSustain,
  onTriggerAll,
  onSetHarmonicCount,
  onSetUseEnvelope,
  onSetMasterVolume,
  onToggleTheme,
  onTogglePresenter,
  onToggleMicPanel,
  onToggleMystery
}: HeaderBarProps) {
  return (
    <header className="panel">
      <div className="header-top">
        <div className="brand-group">
          <h1 className="brand-title">
            <img src="./icon.svg" alt="" width={28} height={28} style={{ borderRadius: 7 }} />
            <span>Fourier Instrument Lab</span>
          </h1>
          <p className="brand-subtitle">
            Explore how overtones, wave shapes, and ADSR envelopes give every musical instrument its unique voice.
          </p>
        </div>

        <div className="transport-group">
          <button
            id="btn-sustain"
            type="button"
            disabled={micListening}
            className={`btn ${isSustaining ? 'btn-danger' : 'btn-primary'}`}
            onClick={onToggleSustain}
            title="Shortcut: Space"
          >
            <span>{isSustaining ? '■' : '▶'}</span>
            <span>{isSustaining ? 'Stop Sound' : 'Hold Sound'}</span>
          </button>

          <button
            id="btn-trigger-all"
            type="button"
            disabled={micListening}
            className="btn"
            onClick={onTriggerAll}
            title="Play a timed note or chord with envelopes (Shortcut: Enter)"
          >
            <span>♪</span>
            <span>Play Note / Chord</span>
          </button>

          <button
            id="btn-mic-toggle"
            type="button"
            className={`btn ${micPanelOpen ? 'btn-teal' : ''}`}
            onClick={onToggleMicPanel}
            title="Capture harmonics from a real instrument or voice"
          >
            <span>Mic Capture</span>
          </button>

          <button
            id="btn-mystery-toggle"
            type="button"
            className={`btn ${mysteryActive ? 'btn-active-soft' : ''}`}
            onClick={onToggleMystery}
            title="Hide instrument name for a classroom guessing game"
          >
            <span>{mysteryActive ? 'Exit Mystery Quiz' : 'Mystery Quiz'}</span>
          </button>
        </div>
      </div>

      <div className="header-controls">
        <div className="control-cluster">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <span className="muted" style={{ fontSize: '0.8rem', fontWeight: 600 }}>
              Harmonics:
            </span>
            <div className="segmented" role="group" aria-label="Harmonic count">
              <button
                id="btn-harmonics-5"
                type="button"
                className={`segmented-btn ${harmonicCount === 5 ? 'is-active' : ''}`}
                onClick={() => onSetHarmonicCount(5)}
              >
                5 (1 + 4 Overtones)
              </button>
              <button
                id="btn-harmonics-12"
                type="button"
                className={`segmented-btn ${harmonicCount === 12 ? 'is-active' : ''}`}
                onClick={() => onSetHarmonicCount(12)}
              >
                12 (1 + 11 Overtones)
              </button>
            </div>
          </div>

          <label className="checkbox-label" htmlFor="toggle-adsr-envelope">
            <input
              id="toggle-adsr-envelope"
              type="checkbox"
              checked={useEnvelope}
              onChange={(e) => onSetUseEnvelope(e.target.checked)}
            />
            <span>Instrument ADSR Envelope</span>
          </label>
        </div>

        <div className="control-cluster">
          <div className="volume-group">
            <label htmlFor="master-volume" className="muted">
              Master
            </label>
            <input
              id="master-volume"
              type="range"
              min={0}
              max={100}
              value={Math.round(masterVolume * 100)}
              className="range-input"
              style={{ width: 92 }}
              onChange={(e) => onSetMasterVolume(Number(e.target.value) / 100)}
            />
            <span className="mono muted" style={{ width: 34, textAlign: 'right' }}>
              {Math.round(masterVolume * 100)}%
            </span>
          </div>

          <button
            id="btn-presenter-mode"
            type="button"
            className={`btn btn-sm ${presenterMode ? 'btn-active-soft' : ''}`}
            onClick={onTogglePresenter}
            title="Larger text & sliders for classroom projectors (Shortcut: P)"
          >
            {presenterMode ? 'Presenter: ON' : 'Presenter Mode'}
          </button>

          <button
            id="btn-theme-toggle"
            type="button"
            className="btn btn-sm"
            onClick={onToggleTheme}
            title="Switch between Daylight Projector Light Mode and Studio Dark Mode"
          >
            {theme === 'light' ? 'Dark Mode' : 'Light Mode'}
          </button>
        </div>
      </div>
    </header>
  );
}
