import { tableIds, type Wavetable } from './wavetables'

export const WAVES = ['sine', 'triangle', 'sawtooth', 'square'] as const
export type Wave = (typeof WAVES)[number]
export const MAX_UNISON_VOICES = 16
export const SUB_WAVES = ['sine', 'rounded-sine', 'triangle', 'sawtooth', 'square', 'pulse'] as const
export type SubWave = (typeof SUB_WAVES)[number]
export interface SubOscillator {
  enabled: boolean
  wave: SubWave
  octave: number
  level: number
  route: 'f1' | 'f2'
  directOut: boolean
}
export type Source = 'lfo' | 'env2'
export type Target = `o${0 | 1 | 2}.${'pitch' | 'level'}` | `f${0 | 1}.${'cutoff' | 'resonance'}` | 'volume'
export interface Envelope {
  attack: number
  decay: number
  sustain: number
  release: number
}
export interface Oscillator {
  enabled: boolean
  wave: Wave | Wavetable
  level: number
  pitch: number
  fine: number
  voices: number
  detune: number
  route: 'f1' | 'f2' | 'bypass'
}
export interface Filter {
  enabled: boolean
  type: 'lowpass' | 'highpass' | 'bandpass'
  cutoff: number
  resonance: number
}
export interface Connection {
  source: Source
  target: Target
  amount: number
}
export interface Patch {
  version: 1
  name: string
  oscillators: Oscillator[]
  sub: SubOscillator
  filters: Filter[]
  routing: 'series' | 'parallel'
  env: Envelope
  env2: Envelope
  lfo: { wave: Wave; rate: number }
  routes: Connection[]
  volume: number
}
export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
export const frequency = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
export const unisonOffsets = (count: number, spread: number) =>
  Array.from({ length: count }, (_, i) => (count === 1 ? 0 : ((2 * i) / (count - 1) - 1) * spread))
export const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T
export const DEFAULT_PATCH: Patch = {
  version: 1,
  name: 'My first sound',
  volume: 0.45,
  routing: 'parallel',
  sub: { enabled: false, wave: 'sine', octave: -1, level: 0.5, route: 'f1', directOut: false },
  oscillators: [0, 1, 2].map((i) => ({
    enabled: i === 0,
    wave: 'sine',
    level: 0.7,
    pitch: 0,
    fine: 0,
    voices: 1,
    detune: 12,
    route: 'f1',
  })),
  filters: [
    { enabled: true, type: 'lowpass', cutoff: 12000, resonance: 0.7 },
    { enabled: false, type: 'lowpass', cutoff: 4000, resonance: 0.7 },
  ],
  env: { attack: 0.015, decay: 0.3, sustain: 0.7, release: 0.4 },
  env2: { attack: 0.1, decay: 0.6, sustain: 0.3, release: 0.5 },
  lfo: { wave: 'sine', rate: 3 },
  routes: [],
}
export const TARGETS: { id: Target; label: string; scale: number; unit: string }[] = [
  ...([0, 1, 2] as const).flatMap((i) => [
    { id: `o${i}.pitch` as Target, label: `Oscillator ${i + 1} pitch`, scale: 1200, unit: '±12 semitones' },
    { id: `o${i}.level` as Target, label: `Oscillator ${i + 1} level`, scale: 0.5, unit: '±50% level' },
  ]),
  ...([0, 1] as const).flatMap((i) => [
    { id: `f${i}.cutoff` as Target, label: `Filter ${i + 1} cutoff`, scale: 4800, unit: '±4 octaves' },
    { id: `f${i}.resonance` as Target, label: `Filter ${i + 1} resonance`, scale: 10, unit: '±10 resonance' },
  ]),
  { id: 'volume', label: 'Output level', scale: 0.5, unit: '±50% level' },
]
export function envelopeLevel(env: Envelope, time: number, releaseAt?: number): number {
  if (time < 0) return 0
  if (releaseAt !== undefined && time >= releaseAt) {
    return envelopeLevel(env, releaseAt) * Math.max(0, 1 - (time - releaseAt) / Math.max(0.005, env.release))
  }
  if (time < env.attack) return time / Math.max(0.005, env.attack)
  if (time < env.attack + env.decay)
    return 1 - ((1 - env.sustain) * (time - env.attack)) / Math.max(0.005, env.decay)
  return env.sustain
}
export function setConnection(patch: Patch, source: Source, target: Target, amount: number): Patch {
  return {
    ...patch,
    routes: [
      ...patch.routes.filter((r) => r.source !== source || r.target !== target),
      { source, target, amount: clamp(amount, -1, 1) },
    ],
  }
}
export function advancedSummary(p: Patch): string[] {
  return [
    p.sub.enabled ? 'Sub oscillator is enabled' : '',
    p.filters[0].type !== 'lowpass' ? 'Filter 1 uses ' + p.filters[0].type : '',
    p.filters[1].enabled ? 'Filter 2 is enabled' : '',
    p.routing === 'series' ? 'Filters run in series' : '',
    p.oscillators.some((o) => o.route !== 'f1') ? 'Custom oscillator routing' : '',
    p.routes.some((r) => r.source === 'env2') ? 'ENV 2 modulation' : '',
    p.routes.filter((r) => r.source === 'lfo').length > 1 ||
    p.routes.some((r) => r.source === 'lfo' && !['o0.pitch', 'f0.cutoff', 'volume'].includes(r.target))
      ? 'Custom LFO routing'
      : '',
  ].filter(Boolean)
}
export function simplify(p: Patch): Patch {
  return {
    ...p,
    routing: 'parallel',
    sub: { ...p.sub, enabled: false },
    filters: [
      { ...p.filters[0], type: 'lowpass' },
      { ...p.filters[1], enabled: false },
    ],
    oscillators: p.oscillators.map((o) => ({ ...o, route: 'f1' })),
    routes: p.routes
      .filter((r) => r.source === 'lfo' && ['o0.pitch', 'f0.cutoff', 'volume'].includes(r.target))
      .slice(0, 1),
  }
}

function record(v: unknown): Record<string, unknown> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('Expected a preset object.')
  return v as Record<string, unknown>
}
function number(v: unknown, min: number, max: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max)
    throw new Error(`Preset contains a value outside ${min}–${max}.`)
  return v
}
function choice<T extends string>(v: unknown, values: readonly T[]): T {
  if (typeof v !== 'string' || !values.includes(v as T))
    throw new Error('Preset contains an unsupported option.')
  return v as T
}
function boolean(v: unknown): boolean {
  if (typeof v !== 'boolean') throw new Error('Preset contains an invalid switch.')
  return v
}
function readEnvelope(v: unknown): Envelope {
  const e = record(v)
  return {
    attack: number(e.attack, 0.005, 4),
    decay: number(e.decay, 0.005, 4),
    sustain: number(e.sustain, 0, 1),
    release: number(e.release, 0.005, 5),
  }
}
export function parsePatch(value: unknown): Patch {
  const p = record(value)
  if (p.version !== 1)
    throw new Error('This preset version is not supported. Use a version 1 Synth Explorer preset.')
  if (typeof p.name !== 'string' || !p.name.trim() || p.name.length > 60)
    throw new Error('Give the sound a name of 1–60 characters.')
  if (
    !Array.isArray(p.oscillators) ||
    p.oscillators.length !== 3 ||
    !Array.isArray(p.filters) ||
    p.filters.length !== 2
  )
    throw new Error('A preset must contain three oscillators and two filters.')
  const oscillators = p.oscillators.map((v) => {
    const o = record(v),
      voices = number(o.voices, 1, MAX_UNISON_VOICES),
      pitch = number(o.pitch, -24, 24)
    if (!Number.isInteger(voices) || !Number.isInteger(pitch))
      throw new Error('Voice counts and semitones must be whole numbers.')
    return {
      enabled: boolean(o.enabled),
      wave: choice(o.wave, [...WAVES, ...tableIds]),
      level: number(o.level, 0, 1),
      pitch,
      fine: number(o.fine, -100, 100),
      voices,
      detune: number(o.detune, -50, 50),
      route: choice(o.route, ['f1', 'f2', 'bypass'] as const),
    }
  })
  const filters = p.filters.map((v) => {
    const f = record(v)
    return {
      enabled: boolean(f.enabled),
      type: choice(f.type, ['lowpass', 'highpass', 'bandpass'] as const),
      cutoff: number(f.cutoff, 20, 18000),
      resonance: number(f.resonance, 0.1, 15),
    }
  })
  if (!Array.isArray(p.routes) || p.routes.length > 22)
    throw new Error('Preset has too many modulation connections.')
  const routes = p.routes.map((v) => {
    const r = record(v)
    return {
      source: choice(r.source, ['lfo', 'env2'] as const),
      target: choice(
        r.target,
        TARGETS.map((t) => t.id),
      ),
      amount: number(r.amount, -1, 1),
    }
  })
  if (new Set(routes.map((r) => r.source + r.target)).size !== routes.length)
    throw new Error('Preset has duplicate connections.')
  const lfo = record(p.lfo)
  // Version 1 presets from before the Sub module keep their original sound.
  const sub = p.sub === undefined ? { ...DEFAULT_PATCH.sub } : record(p.sub)
  const octave = number(sub.octave, -4, 2)
  if (!Number.isInteger(octave)) throw new Error('Sub octave must be a whole number.')
  return {
    version: 1,
    name: p.name.trim(),
    oscillators,
    sub: {
      enabled: boolean(sub.enabled),
      wave: choice(sub.wave, SUB_WAVES),
      octave,
      level: number(sub.level, 0, 1),
      route: choice(sub.route, ['f1', 'f2'] as const),
      directOut: boolean(sub.directOut),
    },
    filters,
    routes,
    env: readEnvelope(p.env),
    env2: readEnvelope(p.env2),
    lfo: { wave: choice(lfo.wave, WAVES), rate: number(lfo.rate, 0.1, 20) },
    routing: choice(p.routing, ['series', 'parallel'] as const),
    volume: number(p.volume, 0, 1),
  }
}
export const WARM_KEYS = clone(DEFAULT_PATCH)
WARM_KEYS.name = 'Warm Keys'
WARM_KEYS.oscillators[0] = { ...WARM_KEYS.oscillators[0], wave: 'epiano_0003', level: 0.92 }
WARM_KEYS.filters[0].cutoff = 3400
WARM_KEYS.env = { attack: 0.009, decay: 0.85, sustain: 0.42, release: 0.48 }

export const PRESET_OCTAVES: Record<string, number> = {
  'Velvet Bass': 2,
  'String Cloud': 3,
  'Pure Tone': 4,
  Pluck: 5,
  'Soft Pad': 4,
  Bass: 2,
  Wobble: 2,
}
export const PRESETS = (() => {
  const pure = clone(DEFAULT_PATCH)
  pure.name = 'Pure Tone'
  const pluck = clone(DEFAULT_PATCH)
  pluck.name = 'Pluck'
  pluck.oscillators[0].wave = 'triangle'
  pluck.env = { attack: 0.005, decay: 0.7, sustain: 0, release: 0.2 }
  const pad = clone(DEFAULT_PATCH)
  pad.name = 'Soft Pad'
  pad.oscillators[0] = { ...pad.oscillators[0], wave: 'sawtooth', voices: 3, detune: 9 }
  pad.filters[0].cutoff = 1800
  pad.env = { attack: 1.2, decay: 0.6, sustain: 0.8, release: 1.8 }
  const bass = clone(DEFAULT_PATCH)
  bass.name = 'Bass'
  bass.oscillators[0] = { ...bass.oscillators[0], wave: 'square', pitch: -12 }
  bass.filters[0].cutoff = 650
  bass.env = { attack: 0.01, decay: 0.3, sustain: 0.45, release: 0.12 }
  const wobble = clone(bass)
  wobble.name = 'Wobble'
  wobble.oscillators[0].wave = 'sawtooth'
  wobble.filters[0].resonance = 3
  wobble.lfo.rate = 2
  wobble.routes = [{ source: 'lfo', target: 'f0.cutoff', amount: 0.35 }]
  const velvet = clone(DEFAULT_PATCH)
  velvet.name = 'Velvet Bass'
  velvet.oscillators[0] = { ...velvet.oscillators[0], wave: 'ebass_0002', level: 0.95 }
  velvet.filters[0] = { ...velvet.filters[0], cutoff: 480, resonance: 2.2 }
  velvet.env = { attack: 0.006, decay: 0.28, sustain: 0.72, release: 0.1 }

  const glass = clone(DEFAULT_PATCH)
  glass.name = 'Glass Pluck'
  glass.oscillators[0] = { ...glass.oscillators[0], wave: 'pluckalgo_0004', level: 0.8 }
  glass.oscillators[1] = { ...glass.oscillators[1], enabled: true, wave: 'fmsynth_0001', level: 0.23 }
  glass.filters[0] = { ...glass.filters[0], cutoff: 5200, resonance: 1.6 }
  glass.env = { attack: 0.005, decay: 0.46, sustain: 0.08, release: 0.25 }

  const cloud = clone(DEFAULT_PATCH)
  cloud.name = 'String Cloud'
  cloud.oscillators[0] = { ...cloud.oscillators[0], wave: 'cello_0003', level: 0.86, voices: 3, detune: 5 }
  cloud.oscillators[1] = { ...cloud.oscillators[1], enabled: true, wave: 'flute_0001', level: 0.42 }
  cloud.filters[0].cutoff = 1900
  cloud.lfo.rate = 0.32
  cloud.routes = [{ source: 'lfo', target: 'f0.cutoff', amount: 0.12 }]
  cloud.env = { attack: 0.35, decay: 0.8, sustain: 0.78, release: 1.35 }
  return [pure, pluck, pad, bass, wobble, WARM_KEYS, velvet, glass, cloud]
})()
export const STORAGE_KEY = 'learnhw.synth.session.v1'
export const LIBRARY_KEY = 'learnhw.synth.library.v1'
