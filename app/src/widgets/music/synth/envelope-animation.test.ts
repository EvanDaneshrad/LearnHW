import { describe, expect, it } from 'vitest'
import { ENVELOPE_HOLD, envelopeMarker } from './envelope-animation'

describe('envelope marker on the displayed ADSR curve', () => {
  const env = { attack: 1, decay: 1, sustain: 0.4, release: 2 }
  const releaseStart = env.attack + env.decay + ENVELOPE_HOLD

  it.each([0.25, 1.5, 5])('follows the release line when the key is released at %s seconds', (releaseAt) => {
    for (const progress of [0, 0.1, 0.5, 0.9, 1]) {
      const position = envelopeMarker(env, env, releaseAt + progress * env.release, releaseAt)
      expect(position.time).toBeCloseTo(releaseStart + progress * env.release)
      expect(position.level).toBeCloseTo(env.sustain * (1 - progress))
    }
    expect(envelopeMarker(env, env, releaseAt + 20, releaseAt)).toEqual({
      time: releaseStart + env.release, level: 0,
    })
  })

  it('tracks attack, decay, and sustain on the same curve', () => {
    expect(envelopeMarker(env, env, 0.5)).toEqual({ time: 0.5, level: 0.5 })
    const decay = envelopeMarker(env, env, 1.5)
    expect(decay.time).toBe(1.5)
    expect(decay.level).toBeCloseTo(0.7)
    const held = envelopeMarker(env, env, 100)
    expect(held.time).toBeLessThan(releaseStart)
    expect(held.level).toBe(env.sustain)
  })

  it('stays on the preview when controls change during a sounding note', () => {
    const displayed = { attack: 2, decay: 3, sustain: 0.8, release: 4 }
    expect(envelopeMarker(displayed, env, 0.5)).toEqual({ time: 1, level: 0.5 })
    const decay = envelopeMarker(displayed, env, 1.5)
    expect(decay.time).toBe(3.5)
    expect(decay.level).toBeCloseTo(0.9)
    const release = envelopeMarker(displayed, env, 2.5, 1.5)
    expect(release.time).toBeCloseTo(2 + 3 + ENVELOPE_HOLD + 2)
    expect(release.level).toBeCloseTo(0.4)
  })

  it.each([0, 1])('handles sustain at its boundary %s', (sustain) => {
    const boundary = { ...env, sustain }
    expect(envelopeMarker(boundary, boundary, 2, 1).level).toBeCloseTo(sustain / 2)
  })
})
