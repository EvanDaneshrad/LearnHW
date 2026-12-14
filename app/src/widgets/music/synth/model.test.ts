import { describe, expect, it } from 'vitest'
import { tableIds, tableSample } from './wavetables'
import {
  DEFAULT_PATCH,
  PRESETS,
  advancedSummary,
  clone,
  envelopeLevel,
  frequency,
  parsePatch,
  setConnection,
  simplify,
  unisonOffsets,
} from './model'

describe('musical pitch and thickness', () => {
  it('uses concert A and doubles frequency over an octave', () => {
    expect(frequency(69)).toBe(440)
    expect(frequency(81)).toBe(880)
    expect(frequency(57)).toBe(220)
  })
  it('centers unison copies without detuning a single copy', () => {
    expect(unisonOffsets(1, 30)).toEqual([0])
    expect(unisonOffsets(3, 12)).toEqual([-12, 0, 12])
    unisonOffsets(4, 12).forEach((n, i) => expect(n).toBeCloseTo([-12, -4, 4, 12][i]))
  })
  it('reverses the detune spread for negative values while keeping it centered', () => {
    for (const count of [1, 2, 3, 16]) {
      const offsets = unisonOffsets(count, -50)
      const reversed = unisonOffsets(count, 50).reverse()
      offsets.forEach((offset, i) => expect(offset).toBeCloseTo(reversed[i]))
      expect(offsets.reduce((sum, offset) => sum + offset, 0)).toBeCloseTo(0)
    }
  })
})
describe('ADSR and early note release', () => {
  const env = { attack: 1, decay: 1, sustain: 0.4, release: 2 }
  it('rises, decays, and holds a level rather than timing out sustain', () => {
    expect(envelopeLevel(env, 0)).toBe(0)
    expect(envelopeLevel(env, 0.5)).toBe(0.5)
    expect(envelopeLevel(env, 1)).toBe(1)
    expect(envelopeLevel(env, 1.5)).toBeCloseTo(0.7)
    expect(envelopeLevel(env, 100)).toBe(0.4)
  })
  it.each([0.25, 1.5, 5])('releases from the actual level when let go at %s seconds', (releaseAt) => {
    const level = envelopeLevel(env, releaseAt)
    expect(envelopeLevel(env, releaseAt, releaseAt)).toBeCloseTo(level)
    expect(envelopeLevel(env, releaseAt + 1, releaseAt)).toBeCloseTo(level / 2)
    expect(envelopeLevel(env, releaseAt + 2, releaseAt)).toBe(0)
    expect(envelopeLevel(env, releaseAt + 20, releaseAt)).toBe(0)
  })
})
describe('portable presets', () => {
  it.each(tableIds)('keeps %s playable and portable without adding it to the LFO', (wave) => {
    const patch = clone(DEFAULT_PATCH)
    patch.oscillators[0].wave = wave
    expect(parsePatch(JSON.parse(JSON.stringify(patch)))).toEqual(patch)
    expect(() => parsePatch({ ...patch, lfo: { ...patch.lfo, wave } })).toThrow()
    const samples = Array.from({ length: 512 }, (_, i) => tableSample(wave, i / 512))
    expect(Math.max(...samples.map(Math.abs))).toBeLessThan(1)
    expect(samples.reduce((sum, n) => sum + n, 0) / samples.length).toBeCloseTo(0, 5)
    expect(Math.sqrt(samples.reduce((sum, n) => sum + n * n, 0) / samples.length)).toBeGreaterThan(0.3)
  })
  it('round-trips negative detune and enforces both detune bounds', () => {
    const p = clone(DEFAULT_PATCH)
    p.oscillators.forEach((o, i) => { o.detune = [-50, -12, 50][i] })
    expect(parsePatch(JSON.parse(JSON.stringify(p)))).toEqual(p)
    for (const detune of [-51, 51]) {
      p.oscillators[0].detune = detune
      expect(() => parsePatch(p)).toThrow()
    }
  })
  it('loads older presets with the sub disabled and preserves new sub settings', () => {
    const legacy: Partial<typeof DEFAULT_PATCH> = clone(DEFAULT_PATCH)
    delete legacy.sub
    expect(parsePatch(legacy).sub).toEqual(DEFAULT_PATCH.sub)
    const p = clone(DEFAULT_PATCH)
    p.sub = { enabled: true, wave: 'pulse', octave: -4, level: 0.3, route: 'f2', directOut: true }
    expect(parsePatch(JSON.parse(JSON.stringify(p)))).toEqual(p)
    expect(advancedSummary(p)).toContain('Sub oscillator is enabled')
    expect(simplify(p).sub.enabled).toBe(false)
    expect(p.sub.enabled).toBe(true)
  })
  it.each([
    { octave: -5 }, { octave: 3 }, { octave: -1.5 }, { level: 2 },
    { wave: 'custom' }, { route: 'output' }, { enabled: 'yes' }, { directOut: 1 },
  ])('rejects invalid sub settings %j', (invalid) => {
    expect(() => parsePatch({ ...DEFAULT_PATCH, sub: { ...DEFAULT_PATCH.sub, ...invalid } })).toThrow()
  })
  it('round-trips 16 unison voices and rejects counts above the limit', () => {
    const p = clone(DEFAULT_PATCH)
    p.oscillators.forEach((o) => { o.voices = 16 })
    expect(parsePatch(JSON.parse(JSON.stringify(p)))).toEqual(p)
    p.oscillators[0].voices = 17
    expect(() => parsePatch(p)).toThrow()
  })
  it.each(PRESETS)('round-trips $name including all sound settings', (p) => {
    expect(parsePatch(JSON.parse(JSON.stringify(p)))).toEqual(p)
  })
  it('preserves advanced settings and signed multiple-target connections', () => {
    let p = setConnection(clone(DEFAULT_PATCH), 'env2', 'f1.cutoff', -0.6)
    p = setConnection(p, 'lfo', 'o2.pitch', 0.04)
    p.filters[1].enabled = true
    p.routing = 'series'
    p.oscillators[2].route = 'f2'
    expect(parsePatch(JSON.parse(JSON.stringify(p)))).toEqual(p)
    expect(advancedSummary(p).length).toBeGreaterThan(2)
    const simple = simplify(p)
    expect(advancedSummary(simple)).toEqual([])
    expect(simple.oscillators[0].wave).toBe(p.oscillators[0].wave)
  })
  it('updates a connection rather than making duplicates', () => {
    const p = setConnection(setConnection(DEFAULT_PATCH, 'lfo', 'f0.cutoff', 0.2), 'lfo', 'f0.cutoff', -0.4)
    expect(p.routes).toEqual([{ source: 'lfo', target: 'f0.cutoff', amount: -0.4 }])
  })
  it.each([
    (p: Record<string, unknown>) => {
      p.version = 99
    },
    (p: Record<string, unknown>) => {
      p.volume = Infinity
    },
    (p: Record<string, unknown>) => {
      p.name = ''
    },
    (p: Record<string, unknown>) => {
      p.routes = [{ source: 'lfo', target: '__proto__', amount: 1 }]
    },
    (p: Record<string, unknown>) => {
      p.oscillators = []
    },
    (p: Record<string, unknown>) => {
      p.filters = [{ enabled: true, type: 'lowpass', cutoff: -1, resonance: 1 }, DEFAULT_PATCH.filters[1]]
    },
  ])('rejects invalid values without trusting imported data', (mutate) => {
    const p = clone(DEFAULT_PATCH) as unknown as Record<string, unknown>
    mutate(p)
    expect(() => parsePatch(p)).toThrow()
  })
  it('rejects malformed envelopes, fractional unison, and duplicate routes', () => {
    const p = clone(DEFAULT_PATCH)
    p.env.attack = 0
    expect(() => parsePatch(p)).toThrow()
    p.env.attack = 0.1
    p.oscillators[0].voices = 2.5
    expect(() => parsePatch(p)).toThrow()
    p.oscillators[0].voices = 2
    p.routes = [
      { source: 'lfo', target: 'volume', amount: 0.2 },
      { source: 'lfo', target: 'volume', amount: 0.3 },
    ]
    expect(() => parsePatch(p)).toThrow()
  })
})
