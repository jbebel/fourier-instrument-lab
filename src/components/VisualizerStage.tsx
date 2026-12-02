import type { VoiceConfig } from '../audio/AudioEngine';
import type { AdsrParams } from '../data/presets';
import type { InstrumentBlock, NoteTriggerPulse, ThemeMode, VizMode } from '../state/useLabState';
import { AdsrVisualizer } from './AdsrVisualizer';
import { WaveformCanvas } from './WaveformCanvas';

interface VisualizerStageProps {
  selectedBlock: InstrumentBlock;
  selectedIndex: number;
  voiceConfigs: readonly VoiceConfig[];
  harmonicCount: 5 | 12;
  useEnvelope: boolean;
  vizMode: VizMode;
  showComponents: boolean;
  phaseOffsets: readonly number[] | null;
  theme: ThemeMode;
  presenterMode: boolean;
  maskPresetName: boolean;
  triggerPulse: NoteTriggerPulse | null;
  onSetVizMode: (mode: VizMode) => void;
  onSetShowComponents: (show: boolean) => void;
  onRandomizePhase: () => void;
  onResetPhase: () => void;
  onChangeAdsr: (partial: Partial<AdsrParams>) => void;
}

export function VisualizerStage(props: VisualizerStageProps) {
  const voiceColorVar = `--voice-${props.selectedBlock.colorIndex % 6}`;

  return (
    <section className="stage-grid" aria-label="Waveform and ADSR visualizers">
      <WaveformCanvas
        selectedBlock={props.selectedBlock}
        selectedIndex={props.selectedIndex}
        voiceConfigs={props.voiceConfigs}
        harmonicCount={props.harmonicCount}
        vizMode={props.vizMode}
        showComponents={props.showComponents}
        phaseOffsets={props.phaseOffsets}
        theme={props.theme}
        presenterMode={props.presenterMode}
        maskPresetName={props.maskPresetName}
        onSetVizMode={props.onSetVizMode}
        onSetShowComponents={props.onSetShowComponents}
        onRandomizePhase={props.onRandomizePhase}
        onResetPhase={props.onResetPhase}
      />

      <AdsrVisualizer
        adsr={props.selectedBlock.adsr}
        useEnvelope={props.useEnvelope}
        voiceColorVar={voiceColorVar}
        triggerPulse={props.triggerPulse}
        blockId={props.selectedBlock.id}
        onChangeAdsr={props.onChangeAdsr}
      />
    </section>
  );
}
