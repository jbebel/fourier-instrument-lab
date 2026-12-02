import { useEffect, useRef, useState } from 'react';
import { MicCaptureService, type MicAnalysisFrame } from '../audio/MicCaptureService';
import { MAX_HARMONICS } from '../data/notes';

interface MicCapturePanelProps {
  selectedBlockIndex: number;
  onListeningChange: (listening: boolean) => void;
  onCaptureLocked: (
    harmonics: number[],
    detectedMidi: number | null,
    detectedNoteName: string | null
  ) => void;
  onClose: () => void;
}

const EMPTY_FRAME: MicAnalysisFrame = {
  rms: 0,
  clarity: 0,
  freq: null,
  note: null,
  liveHarmonics: new Array<number>(MAX_HARMONICS).fill(0),
  isCapturing: false,
  captureProgress: 0,
  capturedFramesCount: 0
};

export function MicCapturePanel({
  selectedBlockIndex,
  onListeningChange,
  onCaptureLocked,
  onClose
}: MicCapturePanelProps) {
  const serviceRef = useRef<MicCaptureService | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [lockPitch, setLockPitch] = useState(true);
  const [frame, setFrame] = useState<MicAnalysisFrame>(EMPTY_FRAME);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  useEffect(() => {
    serviceRef.current = new MicCaptureService();
    return () => {
      serviceRef.current?.stop();
      onListeningChange(false);
    };
  }, [onListeningChange]);

  const startListening = async () => {
    setErrorMsg(null);
    setStatusNote(null);
    try {
      await serviceRef.current?.start((nextFrame) => {
        setFrame(nextFrame);
      });
      setIsListening(true);
      onListeningChange(true);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Could not access microphone. Please allow microphone permission in your browser.';
      setErrorMsg(msg);
      setIsListening(false);
      onListeningChange(false);
    }
  };

  const stopListening = () => {
    serviceRef.current?.stop();
    setIsListening(false);
    setFrame(EMPTY_FRAME);
    onListeningChange(false);
  };

  const handleCaptureAndLock = () => {
    if (!serviceRef.current || !isListening) return;
    setErrorMsg(null);
    setStatusNote('Hold a steady note or vowel for 1.2 seconds…');

    serviceRef.current.beginCapture(1200, (result) => {
      if (!result) {
        setStatusNote(null);
        setErrorMsg(
          'Could not detect a clear steady pitch. Try playing slightly louder or holding a single note without vibrato for 1 second.'
        );
        return;
      }

      stopListening();
      onCaptureLocked(
        result.harmonics,
        lockPitch ? result.note.midi : null,
        result.note.name
      );
      setStatusNote(
        `Locked ${result.note.name} (${result.medianFreq.toFixed(1)} Hz, ${result.framesUsed} clean frames) onto Instrument ${selectedBlockIndex + 1}! Press Hold Sound or Play Note to hear your clone.`
      );
    });
  };

  const centsLabel =
    frame.note !== null
      ? frame.note.centsOff === 0
        ? 'in tune'
        : `${frame.note.centsOff > 0 ? '+' : ''}${frame.note.centsOff} cents`
      : '—';

  return (
    <section className="panel mic-panel" aria-label="Live microphone instrument capture">
      <div className="stage-header">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          <h2 className="stage-title">Live Mic Capture → Lock to Instrument {selectedBlockIndex + 1}</h2>
          {isListening && (
            <span className="mic-status-pill">
              Synth auto-muted while mic is live (prevents speaker feedback)
            </span>
          )}
        </div>

        <button
          type="button"
          className="btn btn-sm"
          onClick={() => {
            stopListening();
            onClose();
          }}
        >
          Close
        </button>
      </div>

      <p className="muted" style={{ margin: 0, fontSize: '0.84rem' }}>
        Play a steady note on any acoustic instrument — or sing a vowel like &ldquo;oooh&rdquo; vs. &ldquo;eeee&rdquo; — to watch its live overtones and lock them onto the sliders!
      </p>

      {errorMsg && <div className="mic-error-box">{errorMsg}</div>}

      {statusNote && (
        <div
          style={{
            padding: '8px 12px',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--accent-teal-soft)',
            border: '1px solid var(--accent-teal)',
            color: 'var(--text-primary)',
            fontSize: '0.82rem',
            fontWeight: 500
          }}
        >
          {statusNote}
        </div>
      )}

      <div className="mic-grid">
        <div className="mic-tuner-box">
          <div className="subtle-text" style={{ fontSize: '0.74rem', fontWeight: 600, textTransform: 'uppercase' }}>
            Detected Pitch
          </div>
          <div className="mic-note-big mono">{frame.note ? frame.note.name : '—'}</div>
          <div className="mono muted" style={{ fontSize: '0.82rem' }}>
            {frame.freq ? `${frame.freq.toFixed(1)} Hz (${centsLabel})` : isListening ? 'Listening for steady tone…' : 'Mic is off'}
          </div>
          <div className="subtle-text mono" style={{ fontSize: '0.74rem' }}>
            Clarity: {Math.round(frame.clarity * 100)}%
          </div>
        </div>

        <div className="mic-spectrum-box">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem' }}>
            <span style={{ fontWeight: 600 }}>Live Detected Harmonics (1× – 12×)</span>
            <span className="subtle-text mono">
              {frame.isCapturing ? `Sampling… ${Math.round(frame.captureProgress * 100)}%` : '8192-pt FFT'}
            </span>
          </div>

          <div className="mic-bars">
            {frame.liveHarmonics.map((val, idx) => (
              <div key={idx} className="mic-bar-col">
                <div className="mic-bar-track">
                  <div className="mic-bar-fill" style={{ height: `${Math.round(val * 100)}%` }} />
                </div>
                <span className="mono subtle-text" style={{ fontSize: '0.72rem' }}>
                  {idx + 1}×
                </span>
              </div>
            ))}
          </div>

          {frame.isCapturing && (
            <div className="capture-progress-track">
              <div
                className="capture-progress-fill"
                style={{ width: `${Math.round(frame.captureProgress * 100)}%` }}
              />
            </div>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          {!isListening ? (
            <button id="btn-mic-start" type="button" className="btn btn-teal" onClick={() => void startListening()}>
              Start Listening (Enable Mic)
            </button>
          ) : (
            <>
              <button
                id="btn-mic-capture-lock"
                type="button"
                className="btn btn-primary"
                disabled={frame.isCapturing}
                onClick={handleCaptureAndLock}
              >
                {frame.isCapturing ? 'Capturing… Hold Steady Note' : 'Capture & Lock to Sliders (1.2s)'}
              </button>
              <button id="btn-mic-stop" type="button" className="btn" onClick={stopListening}>
                Stop Mic
              </button>
            </>
          )}
        </div>

        <label className="checkbox-label" htmlFor="toggle-mic-lock-pitch">
          <input
            id="toggle-mic-lock-pitch"
            type="checkbox"
            checked={lockPitch}
            onChange={(e) => setLockPitch(e.target.checked)}
          />
          <span>Also lock fundamental pitch to detected note</span>
        </label>
      </div>
    </section>
  );
}
