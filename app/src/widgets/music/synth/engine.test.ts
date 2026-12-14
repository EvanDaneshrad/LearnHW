import { afterEach, describe, expect, it, vi } from 'vitest'
import { SynthEngine, scheduleEnvelope, scheduleRelease } from './engine'
import { DEFAULT_PATCH, SUB_WAVES, WARM_KEYS, clone, frequency, setConnection } from './model'

class Param {
  value = 0
  calls: [string, number, number][] = []
  cancelScheduledValues(time: number) {
    this.calls.push(['cancel', 0, time])
  }
  setValueAtTime(value: number, time: number) {
    this.value = value
    this.calls.push(['set', value, time])
    return this
  }
  linearRampToValueAtTime(value: number, time: number) {
    this.value = value
    this.calls.push(['ramp', value, time])
    return this
  }
  setTargetAtTime(value: number, time: number) {
    this.value = value
    this.calls.push(['target', value, time])
    return this
  }
}
class Node {
  kind = ''
  periodicWave?: unknown
  setPeriodicWave(wave: unknown) {
    this.periodicWave = wave
    this.type = 'custom'
  }
  connections: (Node | Param)[] = []
  gain = new Param()
  frequency = new Param()
  detune = new Param()
  Q = new Param()
  offset = new Param()
  threshold = new Param()
  knee = new Param()
  ratio = new Param()
  attack = new Param()
  release = new Param()
  type = 'sine'
  stopped = false
  started = false
  curve?: Float32Array
  fftSize = 2048
  connect<T extends Node | Param>(node: T): T {
    this.connections.push(node)
    return node
  }
  disconnect(node?: Node | Param) {
    this.connections = node ? this.connections.filter((n) => n !== node) : []
  }
  start() {
    this.started = true
  }
  stop() {
    this.stopped = true
  }
}
class Context {
  currentTime = 0
  sampleRate = 48000
  state = 'running'
  destination = new Node()
  nodes: Node[] = []
  make(kind = '') {
    const n = new Node()
    n.kind = kind
    this.nodes.push(n)
    return n
  }
  createGain = () => this.make()
  createOscillator = () => this.make('oscillator')
  createConstantSource = () => this.make()
  createBiquadFilter = () => this.make('filter')
  createPeriodicWave = (real: Float32Array, imag: Float32Array) => ({ real, imag })
  createAnalyser = () => this.make()
  createDynamicsCompressor = () => this.make()
  createWaveShaper = () => this.make()
  async resume() {
    this.state = 'running'
  }
  async close() {
    this.state = 'closed'
  }
}
const asParam = (p: Param) => p as unknown as AudioParam
const setup = () => {
  const context = new Context()
  const engine = new SynthEngine(clone(DEFAULT_PATCH), context as unknown as AudioContext)
  return { context, engine }
}
afterEach(() => {
  vi.useRealTimers()
})
describe('scheduled audio envelope', () => {
  it('schedules a rise, decay, and release from an unfinished attack', () => {
    const p = new Param(),
      env = { attack: 1, decay: 1, sustain: 0.5, release: 2 }
    scheduleEnvelope(asParam(p), env, 10)
    expect(p.calls).toContainEqual(['ramp', 1, 11])
    expect(p.calls).toContainEqual(['ramp', 0.5, 12])
    scheduleRelease(asParam(p), env, 10, 10.25)
    expect(p.calls.slice(-3)).toEqual([
      ['cancel', 0, 10.25],
      ['set', 0.25, 10.25],
      ['ramp', 0, 12.25],
    ])
  })
})
describe('voice lifecycle and live routing', () => {
  it('shares tables across notes and switches back to a classic wave without losing held keys', () => {
    vi.useFakeTimers()
    const { context, engine } = setup()
    const createWave = vi.spyOn(context, 'createPeriodicWave')
    engine.update(clone(WARM_KEYS))
    engine.noteOn('a', 60)
    engine.noteOn('b', 64)
    const tables = context.nodes.filter((n) => n.type === 'custom')
    expect(tables).toHaveLength(2)
    expect(createWave).toHaveBeenCalledOnce()
    engine.update(setConnection(WARM_KEYS, 'lfo', 'f0.cutoff', 0.2))
    expect(tables.every((n) => n.type === 'custom' && !n.stopped)).toBe(true)
    engine.update(clone(DEFAULT_PATCH))
    vi.advanceTimersByTime(100)
    expect(tables.every((n) => n.stopped)).toBe(true)
    expect(engine.activeNotes).toEqual([60, 64])
    expect(context.nodes.some((n) => !n.stopped && n.type === 'sine' && n.frequency.value === frequency(60))).toBe(true)
    engine.dispose()
    vi.runAllTimers()
  })
  it('keeps the selected patch playable when the browser rejects a table', () => {
    vi.useFakeTimers()
    const { context, engine } = setup()
    context.createPeriodicWave = () => { throw new Error('Unavailable') }
    const patch = clone(WARM_KEYS)
    engine.update(patch)
    engine.noteOn('a', 60)
    expect(engine.usingFallback).toBe(true)
    expect(context.nodes.some((n) => n.started && n.type === 'triangle')).toBe(true)
    expect(patch).toEqual(WARM_KEYS)
    engine.update(clone(DEFAULT_PATCH))
    expect(engine.usingFallback).toBe(false)
    engine.dispose()
    vi.runAllTimers()
  })
  it.each(['f1', 'f2', 'direct'] as const)('routes a single sub through %s, updates its controls, and disposes it', (route) => {
    vi.useFakeTimers()
    const { engine, context } = setup()
    const p = clone(DEFAULT_PATCH)
    p.sub.enabled = true
    p.sub.route = route === 'f2' ? 'f2' : 'f1'
    p.sub.directOut = route === 'direct'
    p.filters[1].enabled = true
    engine.update(p)
    engine.noteOn('sub', 60)
    const sub = context.nodes.find((n) => n.started && n.frequency.value === frequency(48))!
    expect(sub).toBeDefined()
    expect(context.nodes.filter((n) => n.started)).toHaveLength(4) // main + sub + two modulation sources
    const level = sub.connections[0] as Node
    expect(level.gain.value).toBeCloseTo(p.sub.level / 3)
    const filters = context.nodes.filter((n) => n.kind === 'filter')
    if (route === 'direct') expect(filters).not.toContain(level.connections[0])
    else expect(level.connections[0]).toBe(filters[route === 'f1' ? 0 : 1])
    for (const wave of SUB_WAVES) {
      p.sub.wave = wave
      p.sub.octave = -2
      p.sub.level = 0.25
      engine.update(clone(p))
      expect(sub.frequency.value).toBeCloseTo(frequency(36))
      expect(level.gain.value).toBeCloseTo(0.25 / 3)
      expect(sub.type).toBe(wave === 'pulse' || wave === 'rounded-sine' ? 'custom' : wave)
      expect(sub.stopped).toBe(false)
    }
    p.sub.enabled = false
    engine.update(p)
    vi.advanceTimersByTime(100)
    expect(sub.stopped).toBe(true)
    expect(sub.connections).toHaveLength(0)
    engine.dispose()
    vi.runAllTimers()
    expect(context.nodes.filter((n) => n.started).every((n) => n.stopped)).toBe(true)
  })
  it('steals the oldest note at the eight-note limit and allows immediate retrigger', () => {
    vi.useFakeTimers()
    const { engine, context } = setup()
    for (let n = 0; n < 9; n++) engine.noteOn(String(n), 60 + n)
    expect(engine.activeNotes).toHaveLength(8)
    expect(engine.activeNotes).not.toContain(60)
    engine.noteOff('8')
    context.currentTime = 0.1
    engine.noteOn('8', 68)
    expect(engine.activeNotes).toContain(68)
    engine.dispose()
    vi.runAllTimers()
    expect(context.state).toBe('closed')
    expect(context.nodes.filter((n) => n.started).every((n) => n.stopped)).toBe(true)
  })
  it.each([5, 16])('keeps sound controls live with %i unison copies, supports routing, and cleans old graphs', (copies) => {
    vi.useFakeTimers()
    const { engine, context } = setup()
    engine.noteOn('a', 60)
    let p = clone(DEFAULT_PATCH)
    p.oscillators[0].voices = copies
    p.oscillators[1].enabled = true
    p.oscillators[1].route = 'f2'
    p.filters[1].enabled = true
    p.routing = 'series'
    p = setConnection(setConnection(p, 'lfo', 'o0.pitch', 0.1), 'env2', 'f1.cutoff', -0.5)
    engine.update(p)
    vi.advanceTimersByTime(100)
    expect(engine.activeNotes).toEqual([60])
    expect(context.nodes.filter((n) => n.started && !n.stopped).length).toBe(copies + 3) // unison copies + second oscillator + two modulation sources
    const stableSources = context.nodes.filter((n) => n.started && !n.stopped)
    const previousConnections = stableSources.map((n) => n.connections[0])
    for (let i = 0; i < 20; i++) {
      p.filters[0].cutoff += 1
      engine.update(p)
    }
    vi.advanceTimersByTime(100)
    // The LFO and envelope source retain only their current connection.
    const liveSources = context.nodes.filter((n) => n.started && !n.stopped)
    expect(liveSources.every((n) => n.connections.length <= 1)).toBe(true)
    stableSources.forEach((n, i) => expect(n.connections[0]).toBe(previousConnections[i]))
    engine.stop()
    vi.runAllTimers()
    expect(context.nodes.filter((n) => n.started).every((n) => n.stopped)).toBe(true)
    engine.dispose()
    vi.runAllTimers()
  })
  it('releases tails to silence and removes the voice', () => {
    vi.useFakeTimers()
    const { engine } = setup()
    engine.noteOn('a', 60)
    engine.noteOff('a')
    expect(engine.activeNotes).toEqual([])
    vi.advanceTimersByTime(1000)
    engine.noteOn('a', 60)
    expect(engine.activeNotes).toEqual([60])
    engine.dispose()
    vi.runAllTimers()
  })
})
