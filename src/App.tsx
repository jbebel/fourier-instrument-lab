import { useEffect } from 'react';
import { HeaderBar } from './components/HeaderBar';
import { InstrumentBlockCard } from './components/InstrumentBlockCard';
import { MicCapturePanel } from './components/MicCapturePanel';
import { MysteryQuizBanner } from './components/MysteryQuizBanner';
import { VisualizerStage } from './components/VisualizerStage';
import { ENSEMBLE_DEMOS } from './data/presets';
import { useLabState } from './state/useLabState';

export function App() {
  const lab = useLabState();

  // Global keyboard shortcuts for smooth classroom presenting
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'select' || tag === 'textarea' || target?.getAttribute('role') === 'slider') {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        lab.toggleSustaining();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        lab.triggerAllNotes();
      } else if (e.key === '5') {
        lab.setHarmonicCount(5);
      } else if (e.key === '2') {
        lab.setHarmonicCount(12);
      } else if (e.key.toLowerCase() === 'p') {
        lab.setPresenterMode((prev) => !prev);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lab]);

  const selectedIndex = Math.max(
    0,
    lab.blocks.findIndex((b) => b.id === lab.selectedBlock.id)
  );
  const activeCount = lab.voiceConfigs.filter((v) => v.audible).length;

  return (
    <main className="app-shell">
      <HeaderBar
        isSustaining={lab.isSustaining}
        micListening={lab.micListening}
        harmonicCount={lab.harmonicCount}
        useEnvelope={lab.useEnvelope}
        masterVolume={lab.masterVolume}
        theme={lab.theme}
        presenterMode={lab.presenterMode}
        micPanelOpen={lab.micPanelOpen}
        mysteryActive={lab.mystery.active}
        onToggleSustain={lab.toggleSustaining}
        onTriggerAll={lab.triggerAllNotes}
        onSetHarmonicCount={lab.setHarmonicCount}
        onSetUseEnvelope={lab.setUseEnvelope}
        onSetMasterVolume={lab.setMasterVolume}
        onToggleTheme={() => lab.setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        onTogglePresenter={() => lab.setPresenterMode((p) => !p)}
        onToggleMicPanel={() => lab.setMicPanelOpen((open) => !open)}
        onToggleMystery={lab.toggleMysteryMode}
      />

      <MysteryQuizBanner
        mystery={lab.mystery}
        onReveal={lab.revealMystery}
        onNext={lab.nextMysteryRound}
        onToggleHideSliders={lab.setMysteryHideSliders}
        onPlayNote={() => lab.triggerSingleBlock(lab.selectedBlock.id, undefined, 1.2)}
        onExit={lab.toggleMysteryMode}
      />

      {lab.micPanelOpen && (
        <MicCapturePanel
          selectedBlockIndex={selectedIndex}
          onListeningChange={lab.setMicListening}
          onCaptureLocked={lab.applyMicCapture}
          onClose={() => lab.setMicPanelOpen(false)}
        />
      )}

      <VisualizerStage
        selectedBlock={lab.selectedBlock}
        selectedIndex={selectedIndex}
        voiceConfigs={lab.voiceConfigs}
        harmonicCount={lab.harmonicCount}
        useEnvelope={lab.useEnvelope}
        vizMode={lab.vizMode}
        showComponents={lab.showComponents}
        phaseOffsets={lab.phaseOffsets}
        theme={lab.theme}
        presenterMode={lab.presenterMode}
        maskPresetName={lab.mystery.active && !lab.mystery.revealed}
        triggerPulse={lab.triggerPulse}
        onSetVizMode={lab.setVizMode}
        onSetShowComponents={lab.setShowComponents}
        onRandomizePhase={lab.randomizePhase}
        onResetPhase={lab.resetPhase}
        onChangeAdsr={(partial) => lab.updateBlockAdsr(lab.selectedBlock.id, partial)}
      />

      {/* Ensemble Controls Toolbar */}
      <div className="ensemble-toolbar">
        <div className="ensemble-title-row">
          <h2 className="section-heading">Instrument Blocks</h2>
          <span className="count-pill mono">
            {activeCount} of {lab.blocks.length} active
          </span>
        </div>

        <div className="control-cluster" style={{ gap: 8 }}>
          {ENSEMBLE_DEMOS.map((demo) => (
            <button
              key={demo.id}
              id={`btn-demo-${demo.id}`}
              type="button"
              className="btn btn-sm"
              title={demo.description}
              onClick={() => lab.loadEnsembleDemo(demo.id)}
            >
              ✦ {demo.name}
            </button>
          ))}

          <button
            id="btn-add-block"
            type="button"
            className="btn btn-sm btn-primary"
            disabled={lab.blocks.length >= 6}
            onClick={lab.addBlock}
          >
            + Add Instrument Block
          </button>
        </div>
      </div>

      {/* Modular Instrument Blocks List */}
      <section className="blocks-list" aria-label="Instrument synthesizer blocks">
        {lab.blocks.map((block, index) => {
          const isMysteryTarget = lab.mystery.active && !lab.mystery.revealed && block.id === lab.selectedBlock.id;
          return (
            <InstrumentBlockCard
              key={block.id}
              block={block}
              index={index}
              isSelected={block.id === lab.selectedBlock.id}
              canRemove={lab.blocks.length > 1}
              harmonicCount={lab.harmonicCount}
              micListening={lab.micListening}
              mysteryMasked={isMysteryTarget}
              hideSliders={lab.mystery.hideSliders}
              onSelect={() => lab.setSelectedBlockId(block.id)}
              onChangeNote={(midi) => lab.updateBlockNote(block.id, midi)}
              onSelectPreset={(presetId) => lab.applyPreset(block.id, presetId)}
              onChangeHarmonic={(k, val) => lab.updateHarmonic(block.id, k, val)}
              onTestNote={(freqOverride) => lab.triggerSingleBlock(block.id, freqOverride, 1.05)}
              onToggleKeyboard={() => lab.toggleBlockKeyboard(block.id)}
              onToggleMute={() => lab.toggleBlockMute(block.id)}
              onToggleSolo={() => lab.toggleBlockSolo(block.id)}
              onChangeVolume={(vol) => lab.updateBlockVolume(block.id, vol)}
              onRemove={() => lab.removeBlock(block.id)}
            />
          );
        })}
      </section>

      <footer className="panel shortcuts-footer hide-in-presenter">
        <div>
          <strong>Shortcuts:</strong> <span className="kbd">Space</span> Hold / Stop &nbsp;·&nbsp;{' '}
          <span className="kbd">Enter</span> Play Note / Chord &nbsp;·&nbsp; <span className="kbd">5</span> /{' '}
          <span className="kbd">2</span> Switch 5 vs 12 Harmonics &nbsp;·&nbsp; <span className="kbd">P</span> Presenter Mode
        </div>
        <div className="subtle-text">Tip: Click &amp; drag horizontally across sliders to draw a harmonic curve.</div>
      </footer>
    </main>
  );
}
