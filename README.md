# Fourier Instrument Lab

**[Try the Live App → https://jbebel.github.io/fourier-instrument-lab/](https://jbebel.github.io/fourier-instrument-lab/)**

An interactive educational web synthesizer designed for live music demonstrations (like summer music camps) and hands-on exploration of how musical timbre works.

## Key Features
- **Additive Fourier Synthesis (`5` vs. `12` Harmonics):** Compare a fundamental + 4 overtones against 12 harmonics in real time, with click-and-sweep vertical harmonic faders.
- **17 Curated Presets:** 11 Acoustic Instruments (*Flute, Clarinet, Saxophone, Oboe, Violin, Trumpet, French Horn, Piano, Acoustic Guitar, Pipe Organ, Tubular Bells*) and 6 Classic Waveforms (*Pure Sine, Square, Sawtooth, Triangle, Pulse / Spike, Even-Only Arch*), each paired with a concise acoustic insight.
- **Waveform & Ohm’s Acoustic Law Visualizer:** View the summed waveform alongside individual component sine waves, switch to a real-time multi-instrument oscilloscope, or click **Randomize Phase** to morph the waveform visually while keeping the sound unchanged.
- **Visual ADSR Envelope:** Inspect Attack–Decay–Sustain–Release curves with a live animated playhead, toggle between realistic instrument envelopes and flat organ sustain, or expand **Edit ADSR** to experiment live.
- **Live Mic Capture → Lock to Sliders:** Play a real instrument or sing a vowel into your laptop microphone to detect fundamental pitch and harmonics, then lock the captured overtones (and optionally the pitch) directly onto the sliders.
- **Multi-Instrument Blocks:** Layer up to 6 simultaneous instruments on different pitches with Mute/Solo/Volume controls and one-click ensemble demos.
- **Music Camp Presentation Tools:** Daylight Projector Light Mode (default) + Studio Dark Mode, high-legibility **Presenter Mode** (`P`), **Mystery Instrument Quiz**, keyboard shortcuts, and offline PWA support.

## Quick Start

```bash
npm install
npm run dev
```

## Scripts

- `npm run dev` — Start local development server
- `npm test` — Run automated DSP & data integrity tests (Vitest)
- `npm run typecheck` — Run strict TypeScript type checking
- `npm run build` — Build static offline-ready bundle into `dist/`
- `npm run preview` — Preview the production build locally

## Hosting for Free (GitHub Pages / Netlify)

The project uses relative paths (`base: './'`) in `vite.config.ts`, so you can publish the contents of `dist/` directly to GitHub Pages, Netlify, or Cloudflare Pages—or install it as a PWA on your laptop for 100% Wi-Fi-free camp presentations.
