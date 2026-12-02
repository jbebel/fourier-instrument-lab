import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { audioEngine, type VoiceConfig } from '../audio/AudioEngine';
import { generateRandomPhases } from '../audio/dsp';
import { getNoteByMidi, MAX_HARMONICS } from '../data/notes';
import {
  DEFAULT_ADSR,
  ENSEMBLE_DEMOS,
  PRESET_MAP,
  QUIZ_PRESETS,
  type AdsrParams
} from '../data/presets';

export type ThemeMode = 'light' | 'dark';
export type VizMode = 'wave' | 'mix';

export interface InstrumentBlock {
  id: number;
  presetId: string; // preset ID, 'custom', or 'mic-captured'
  customLabel?: string;
  harmonics: number[];
  signs?: number[];
  adsr: AdsrParams;
  midi: number;
  freq: number;
  volume: number;
  muted: boolean;
  solo: boolean;
  showKeyboard: boolean;
  colorIndex: number; // 0..5
}

export interface MysteryQuizState {
  active: boolean;
  targetPresetId: string | null;
  revealed: boolean;
  hideSliders: boolean;
  round: number;
}

export interface NoteTriggerPulse {
  timestamp: number;
  durationSec: number;
  blockId: number | 'all';
}

const SUGGESTED_NEXT_BLOCKS: readonly { presetId: string; midi: number }[] = [
  { presetId: 'flute', midi: 64 },   // E4
  { presetId: 'horn', midi: 48 },    // C3
  { presetId: 'violin', midi: 67 },  // G4
  { presetId: 'oboe', midi: 60 },    // C4
  { presetId: 'trumpet', midi: 62 }  // D4
];

function makeBlock(
  id: number,
  colorIndex: number,
  presetId = 'clarinet',
  midi = 60,
  volume = 0.85
): InstrumentBlock {
  const preset = PRESET_MAP[presetId] ?? PRESET_MAP.clarinet;
  const note = getNoteByMidi(midi);
  return {
    id,
    presetId: preset.id,
    harmonics: [...preset.harmonics],
    signs: preset.signs ? [...preset.signs] : undefined,
    adsr: { ...preset.adsr },
    midi: note.midi,
    freq: note.freq,
    volume,
    muted: false,
    solo: false,
    showKeyboard: false,
    colorIndex
  };
}

export function useLabState() {
  const nextIdRef = useRef(2);

  const [theme, setTheme] = useState<ThemeMode>('light');
  const [presenterMode, setPresenterMode] = useState(false);
  const [harmonicCount, setHarmonicCount] = useState<5 | 12>(12);
  const [useEnvelope, setUseEnvelope] = useState(true);
  const [isSustaining, setIsSustaining] = useState(false);
  const [masterVolume, setMasterVolume] = useState(0.75);
  const [vizMode, setVizMode] = useState<VizMode>('wave');
  const [showComponents, setShowComponents] = useState(true);
  const [phaseOffsets, setPhaseOffsets] = useState<number[] | null>(null);
  const [micPanelOpen, setMicPanelOpen] = useState(false);
  const [micListening, setMicListening] = useState(false);
  const [triggerPulse, setTriggerPulse] = useState<NoteTriggerPulse | null>(null);

  const [blocks, setBlocks] = useState<InstrumentBlock[]>(() => [
    makeBlock(1, 0, 'clarinet', 60, 0.85)
  ]);
  const [selectedBlockId, setSelectedBlockId] = useState<number>(1);

  const [mystery, setMystery] = useState<MysteryQuizState>({
    active: false,
    targetPresetId: null,
    revealed: false,
    hideSliders: false,
    round: 0
  });

  // Sync HTML theme & presenter attributes
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'light' ? '#f5f1ea' : '#181c21');
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-presenter', String(presenterMode));
  }, [presenterMode]);

  const anySolo = useMemo(() => blocks.some((b) => b.solo), [blocks]);

  const voiceConfigs: VoiceConfig[] = useMemo(() => {
    return blocks.map((b) => ({
      id: b.id,
      freq: b.freq,
      harmonics: b.harmonics,
      signs: phaseOffsets ? undefined : b.signs,
      phaseOffsets: phaseOffsets ?? undefined,
      adsr: b.adsr,
      volume: b.volume,
      audible: anySolo ? b.solo && !b.muted : !b.muted
    }));
  }, [blocks, anySolo, phaseOffsets]);

  // Keep AudioEngine in sync with state
  useEffect(() => {
    audioEngine.setGlobalOptions({ harmonicCount, useEnvelope });
    audioEngine.syncVoices(voiceConfigs);
  }, [harmonicCount, useEnvelope, voiceConfigs]);

  useEffect(() => {
    audioEngine.setMasterVolume(masterVolume);
  }, [masterVolume]);

  useEffect(() => {
    audioEngine.setMicMuted(micListening);
    if (micListening && isSustaining) {
      setIsSustaining(false);
    }
  }, [micListening, isSustaining]);

  const selectedBlock = useMemo(
    () => blocks.find((b) => b.id === selectedBlockId) ?? blocks[0],
    [blocks, selectedBlockId]
  );

  const toggleSustaining = useCallback(() => {
    if (micListening) return;
    setIsSustaining((prev) => {
      const next = !prev;
      audioEngine.setSustaining(next, voiceConfigs);
      return next;
    });
  }, [micListening, voiceConfigs]);

  const stopSound = useCallback(() => {
    setIsSustaining(false);
    audioEngine.stopAll();
  }, []);

  const triggerAllNotes = useCallback(() => {
    if (micListening) return;
    if (isSustaining) setIsSustaining(false);
    audioEngine.triggerChord(voiceConfigs, 1.25);
    setTriggerPulse({ timestamp: performance.now(), durationSec: 1.25, blockId: 'all' });
  }, [micListening, isSustaining, voiceConfigs]);

  const triggerSingleBlock = useCallback(
    (blockId: number, freqOverride?: number, durationSec = 1.05) => {
      if (micListening) return;
      if (isSustaining) setIsSustaining(false);
      const target = voiceConfigs.find((v) => v.id === blockId);
      if (!target) return;
      audioEngine.triggerVoiceNote(target, voiceConfigs, { freqOverride, durationSec });
      setTriggerPulse({ timestamp: performance.now(), durationSec, blockId });
    },
    [micListening, isSustaining, voiceConfigs]
  );

  const addBlock = useCallback(() => {
    setBlocks((prev) => {
      if (prev.length >= 6) return prev;
      const id = nextIdRef.current++;
      const pick = SUGGESTED_NEXT_BLOCKS[(prev.length - 1) % SUGGESTED_NEXT_BLOCKS.length];
      const nextBlock = makeBlock(id, (id - 1) % 6, pick.presetId, pick.midi, 0.82);
      setSelectedBlockId(id);
      return [...prev, nextBlock];
    });
  }, []);

  const removeBlock = useCallback((blockId: number) => {
    setBlocks((prev) => {
      if (prev.length <= 1) return prev;
      const filtered = prev.filter((b) => b.id !== blockId);
      setSelectedBlockId((curr) => (curr === blockId ? filtered[0].id : curr));
      return filtered;
    });
  }, []);

  const applyPreset = useCallback((blockId: number, presetId: string) => {
    const preset = PRESET_MAP[presetId];
    if (!preset) return;
    setBlocks((prev) =>
      prev.map((b) =>
        b.id === blockId
          ? {
              ...b,
              presetId: preset.id,
              customLabel: undefined,
              harmonics: [...preset.harmonics],
              signs: preset.signs ? [...preset.signs] : undefined,
              adsr: { ...preset.adsr }
            }
          : b
      )
    );
  }, []);

  const updateHarmonic = useCallback((blockId: number, index: number, value: number) => {
    const clamped = Math.max(0, Math.min(1, value));
    setBlocks((prev) =>
      prev.map((b) => {
        if (b.id !== blockId) return b;
        const nextHarmonics = [...b.harmonics];
        nextHarmonics[index] = clamped;
        return {
          ...b,
          presetId: 'custom',
          customLabel: undefined,
          signs: undefined,
          harmonics: nextHarmonics
        };
      })
    );
  }, []);

  const updateBlockNote = useCallback((blockId: number, midi: number) => {
    const note = getNoteByMidi(midi);
    setBlocks((prev) =>
      prev.map((b) => (b.id === blockId ? { ...b, midi: note.midi, freq: note.freq } : b))
    );
  }, []);

  const updateBlockAdsr = useCallback((blockId: number, partial: Partial<AdsrParams>) => {
    setBlocks((prev) =>
      prev.map((b) => (b.id === blockId ? { ...b, adsr: { ...b.adsr, ...partial } } : b))
    );
  }, []);

  const toggleBlockMute = useCallback((blockId: number) => {
    setBlocks((prev) => prev.map((b) => (b.id === blockId ? { ...b, muted: !b.muted } : b)));
  }, []);

  const toggleBlockSolo = useCallback((blockId: number) => {
    setBlocks((prev) => prev.map((b) => (b.id === blockId ? { ...b, solo: !b.solo } : b)));
  }, []);

  const updateBlockVolume = useCallback((blockId: number, volume: number) => {
    setBlocks((prev) => prev.map((b) => (b.id === blockId ? { ...b, volume } : b)));
  }, []);

  const toggleBlockKeyboard = useCallback((blockId: number) => {
    setBlocks((prev) =>
      prev.map((b) => (b.id === blockId ? { ...b, showKeyboard: !b.showKeyboard } : b))
    );
  }, []);

  const loadEnsembleDemo = useCallback(
    (demoId: string) => {
      const demo = ENSEMBLE_DEMOS.find((d) => d.id === demoId);
      if (!demo) return;
      setMystery((m) => ({ ...m, active: false }));
      const created = demo.voices.map((v, idx) => {
        const id = nextIdRef.current++;
        return makeBlock(id, idx % 6, v.presetId, v.midi, v.volume);
      });
      setBlocks(created);
      setSelectedBlockId(created[0].id);
      if (demo.id === 'c-major-triad') {
        setVizMode('mix');
      } else {
        setVizMode('wave');
      }
      if (!micListening) {
        const nextVoiceConfigs: VoiceConfig[] = created.map((b) => ({
          id: b.id,
          freq: b.freq,
          harmonics: b.harmonics,
          signs: b.signs,
          phaseOffsets: phaseOffsets ?? undefined,
          adsr: b.adsr,
          volume: b.volume,
          audible: true
        }));
        if (isSustaining) {
          audioEngine.setSustaining(true, nextVoiceConfigs);
        } else {
          audioEngine.triggerChord(nextVoiceConfigs, 1.3);
          setTriggerPulse({ timestamp: performance.now(), durationSec: 1.3, blockId: 'all' });
        }
      }
    },
    [isSustaining, micListening, phaseOffsets]
  );

  const applyMicCapture = useCallback(
    (harmonics: number[], detectedMidi: number | null, detectedNoteName: string | null) => {
      const targetId = selectedBlock?.id ?? blocks[0]?.id;
      if (!targetId) return;
      const padded = Array.from({ length: MAX_HARMONICS }, (_, i) => harmonics[i] ?? 0);
      setBlocks((prev) =>
        prev.map((b) => {
          if (b.id !== targetId) return b;
          const noteUpdate = detectedMidi !== null ? getNoteByMidi(detectedMidi) : null;
          return {
            ...b,
            presetId: 'mic-captured',
            customLabel: detectedNoteName ? `Mic Capture (${detectedNoteName})` : 'Mic Capture',
            harmonics: padded,
            signs: undefined,
            adsr: { ...DEFAULT_ADSR, attack: 0.05, sustain: 0.88 },
            midi: noteUpdate ? noteUpdate.midi : b.midi,
            freq: noteUpdate ? noteUpdate.freq : b.freq
          };
        })
      );
      setHarmonicCount(12);
    },
    [selectedBlock, blocks]
  );

  const randomizePhase = useCallback(() => {
    setPhaseOffsets(generateRandomPhases(MAX_HARMONICS));
  }, []);

  const resetPhase = useCallback(() => {
    setPhaseOffsets(null);
  }, []);

  // ---- Mystery Instrument Quiz ----
  const pickNextMystery = useCallback(
    (excludeId: string | null, keepHideSliders: boolean, currentRound: number) => {
      const pool = QUIZ_PRESETS.filter((p) => p.id !== excludeId);
      const chosen = pool[Math.floor(Math.random() * pool.length)] ?? QUIZ_PRESETS[0];
      const targetId = selectedBlock?.id ?? blocks[0]?.id;

      if (targetId) {
        setBlocks((prev) =>
          prev.map((b) =>
            b.id === targetId
              ? {
                  ...b,
                  presetId: chosen.id,
                  customLabel: undefined,
                  harmonics: [...chosen.harmonics],
                  signs: chosen.signs ? [...chosen.signs] : undefined,
                  adsr: { ...chosen.adsr },
                  muted: false
                }
              : { ...b, muted: true, solo: false }
          )
        );
      }

      setMystery({
        active: true,
        targetPresetId: chosen.id,
        revealed: false,
        hideSliders: keepHideSliders,
        round: currentRound + 1
      });
    },
    [selectedBlock, blocks]
  );

  const toggleMysteryMode = useCallback(() => {
    if (mystery.active) {
      setMystery((m) => ({ ...m, active: false, revealed: false }));
      // Unmute all blocks when exiting quiz
      setBlocks((prev) => prev.map((b) => ({ ...b, muted: false })));
    } else {
      pickNextMystery(null, false, 0);
    }
  }, [mystery.active, pickNextMystery]);

  const revealMystery = useCallback(() => {
    setMystery((m) => ({ ...m, revealed: true }));
  }, []);

  const nextMysteryRound = useCallback(() => {
    pickNextMystery(mystery.targetPresetId, mystery.hideSliders, mystery.round);
  }, [mystery.targetPresetId, mystery.hideSliders, mystery.round, pickNextMystery]);

  const setMysteryHideSliders = useCallback((hide: boolean) => {
    setMystery((m) => ({ ...m, hideSliders: hide }));
  }, []);

  return {
    theme,
    setTheme,
    presenterMode,
    setPresenterMode,
    harmonicCount,
    setHarmonicCount,
    useEnvelope,
    setUseEnvelope,
    isSustaining,
    toggleSustaining,
    stopSound,
    masterVolume,
    setMasterVolume,
    vizMode,
    setVizMode,
    showComponents,
    setShowComponents,
    phaseOffsets,
    randomizePhase,
    resetPhase,
    micPanelOpen,
    setMicPanelOpen,
    micListening,
    setMicListening,
    triggerPulse,
    blocks,
    selectedBlock,
    selectedBlockId,
    setSelectedBlockId,
    voiceConfigs,
    anySolo,
    triggerAllNotes,
    triggerSingleBlock,
    addBlock,
    removeBlock,
    applyPreset,
    updateHarmonic,
    updateBlockNote,
    updateBlockAdsr,
    toggleBlockMute,
    toggleBlockSolo,
    updateBlockVolume,
    toggleBlockKeyboard,
    loadEnsembleDemo,
    applyMicCapture,
    mystery,
    toggleMysteryMode,
    revealMystery,
    nextMysteryRound,
    setMysteryHideSliders
  };
}
