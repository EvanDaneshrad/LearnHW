# Beginner Synth Explorer

## Summary and design

Build a React/TypeScript music widget in the existing website that helps a complete beginner create, play, and save a custom instrument.

- Follow the repository’s style guide, shared components, typography, Harvard-Westlake palette, navigation, and panels.
- Borrow Vital’s arrangement with a compact tabbed oscillator panel on the left (OSC 1, OSC 2, OSC 3, plus Sub in advanced mode), envelopes and LFO on the right, filters beneath the oscillators, and a keyboard below.
- Show all main sections together on laptops; stack them for usable phone interaction.
- Use synth-style knobs with editable numeric fields, pointer dragging, keyboard adjustment, and visible units.
- Include a collapsible explanation panel, live output waveform, and ADSR graphs with draggable handles.
- Open directly into a playable beginner patch. Keep the guide, feature help, and beginner/advanced switch available.

## Instrument and modes

Use browser-native Web Audio without a synth library, backend, or external audio service.

### Beginner mode

- Three oscillators with sine, triangle, sawtooth, and square choices, independent enable switches, level, semitone pitch, and fine tuning. Only oscillator 1 starts enabled.
- Per-oscillator unison with 1–5 copies and adjustable detuning.
- One low-pass filter with cutoff and resonance.
- One volume ADSR envelope controlling each played note.
- One LFO with four shapes, rate, depth, and a pitch/filter/volume destination picker.
- A two-octave piano with octave shifting, printed computer-keyboard shortcuts, mouse/touch input, and chords.

### Advanced mode

- Keep the volume envelope and add an independently editable ENV 2.
- Drag LFO or ENV 2 onto oscillator pitch/level, filter cutoff/resonance, or output level. Also provide click-based routing for keyboard and touch users.
- Support multiple targets, signed connection amounts, visible indicators, and a list for editing/removing connections.
- Unlock two independently enabled filters with low-pass, high-pass, and band-pass types.
- Route oscillators into Filter 1, Filter 2, or bypass. Series sends Filter 1 into Filter 2; parallel mixes their outputs. Disabled filters pass sound onward.
- Returning to beginner mode preserves the sound and summarizes advanced settings, with controls to reopen advanced mode or reset those settings.
- Exclude wavetable morphing, custom LFO drawing, effects, sequencing, recording, and MIDI from this version.

## Learning and saved sounds

- Every feature has a short explanation beside the playable synth and a separate full lesson.
- Use practical beginner language, diagrams, listening tips, experiments, recipes, and common mistakes.
- Distinguish chords from unison, semitones from cents, envelopes from LFOs, and sustain level from ADSR durations.
- The replayable, skippable guide teaches keyboard, waveforms, layering, pitch/unison, filters, ADSR, and LFOs using a temporary teaching patch. Let users keep the result or restore their previous sound.
- Include an advanced walkthrough for source/target connections, amounts, and filter routing.
- Factory presets: Pure Tone, Pluck, Soft Pad, Bass, Wobble.
- Named local saves support loading and deletion, including all advanced settings. Preset file import/export is out of scope.

## Integration and audio behavior

- Add `/music`, `/music/synth-explorer`, `/music/learn/:topic`, a homepage Music card, and Firebase rewrites for direct URLs.
- Keep audio logic, typed patch settings, lesson content, and interface components separate.
- Validate stored patches. Remember the current patch and mode across reloads and lesson navigation. Remain playable without browser storage and explain when sounds can only be kept for the current session.
- Initialize audio after a user gesture. Support eight simultaneous notes including release tails; steal the oldest voice when full.
- Smooth controls, normalize oscillator/unison levels, and limit output peaks.
- Release notes on pointer cancellation, focus loss, navigation, and teardown. Provide Stop sound.
- Respect reduced-motion preferences. Envelope edits apply to the next note; other sound controls update held notes.

## Verification and acceptance

- Test pitch conversion, detuning, envelopes including early release, modulation, filter routing, voice limits/cleanup, and preset validation/serialization.
- Run existing tests and the TypeScript/Vite build.
- Verify mouse, touch, keyboard, chords, numeric controls, envelope dragging, routing, mode switching, local saves, guide restoration, and direct lesson URLs.
- Check responsive layout and accessible controls. Where browser automation is available, inspect rendered layout and real Web Audio output.
- Acceptance: a learner can play immediately, open help without leaving the instrument, complete a guide, make a distinct sound, and save/reload it.
