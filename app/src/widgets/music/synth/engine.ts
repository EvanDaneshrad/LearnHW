import {
  envelopeLevel,
  frequency,
  TARGETS,
  unisonOffsets,
  type Envelope,
  type Patch,
  type Target,
} from './model'
import { subHarmonics } from './sub-wave'
import { createTable, isTable, type Wavetable } from './wavetables'

type Scheduled = OscillatorNode | ConstantSourceNode
interface Bank {
  nodes: AudioNode[]
  sources: Scheduled[]
  params: Map<Target, AudioParam[]>
  oscillators: OscillatorNode[][]
  filters: BiquadFilterNode[]
  input: GainNode
  sub?: { oscillator: OscillatorNode; level: GainNode }
}
export interface VoiceState {
  started: number
  released?: number
  env: Envelope
  env2: Envelope
}
interface Voice extends VoiceState {
  id: string
  midi: number
  amp: GainNode
  output: GainNode
  lfo: OscillatorNode
  envSource: ConstantSourceNode
  bank: Bank
  mods: Map<string, { gain: GainNode; source: Scheduled }>
  timer?: ReturnType<typeof setTimeout>
}

export function scheduleEnvelope(param: AudioParam, env: Envelope, now: number) {
  param.cancelScheduledValues(now)
  param.setValueAtTime(0, now)
  param.linearRampToValueAtTime(1, now + env.attack)
  param.linearRampToValueAtTime(env.sustain, now + env.attack + env.decay)
}
export function scheduleRelease(param: AudioParam, env: Envelope, started: number, now: number) {
  // Compute the exact ramp value ourselves: cancelAndHoldAtTime is not universal.
  const value = envelopeLevel(env, now - started)
  param.cancelScheduledValues(now)
  param.setValueAtTime(value, now)
  param.linearRampToValueAtTime(0, now + env.release)
}
function smooth(param: AudioParam, value: number, time: number) {
  param.setTargetAtTime(value, time, 0.012)
}

export class SynthEngine {
  readonly context: AudioContext
  readonly analyser: AnalyserNode
  private master: GainNode
  private limiter: DynamicsCompressorNode
  private ceiling: WaveShaperNode
  private voices = new Map<string, Voice>()
  private patch: Patch
  private disposed = false
  private subWaves = new Map<string, PeriodicWave>()
  private tables = new Map<Wavetable, PeriodicWave | null>()
  get usingFallback() {
    return this.patch.oscillators.some((o) => o.enabled && isTable(o.wave) && this.tables.get(o.wave) === null)
  }
  lastVoice?: VoiceState
  constructor(patch: Patch, context = new AudioContext()) {
    this.context = context
    this.patch = patch
    this.master = context.createGain()
    this.master.gain.value = patch.volume
    this.limiter = context.createDynamicsCompressor()
    this.limiter.threshold.value = -6
    this.limiter.knee.value = 0
    this.limiter.ratio.value = 20
    this.limiter.attack.value = 0.003
    this.limiter.release.value = 0.1
    this.ceiling = context.createWaveShaper()
    const curve = new Float32Array(2049)
    for (let i = 0; i < curve.length; i++)
      curve[i] = Math.max(-0.95, Math.min(0.95, (2 * i) / (curve.length - 1) - 1))
    this.ceiling.curve = curve
    this.analyser = context.createAnalyser()
    this.analyser.fftSize = 2048
    this.master
      .connect(this.limiter)
      .connect(this.ceiling)
      .connect(this.analyser)
      .connect(context.destination)
  }
  async resume() {
    if (!this.disposed && this.context.state !== 'running') await this.context.resume()
  }
  get activeNotes() {
    return [...this.voices.values()].filter((v) => v.released === undefined).map((v) => v.midi)
  }
  private topology(p: Patch) {
    return JSON.stringify([
      p.routing,
      p.oscillators.map((o) => [o.enabled, o.voices, o.route, o.enabled && o.wave]),
      p.filters.map((f) => f.enabled),
      [p.sub.enabled, p.sub.route, p.sub.directOut],
    ])
  }
  update(patch: Patch) {
    if (this.disposed) return
    const rebuild = this.topology(this.patch) !== this.topology(patch)
    this.patch = patch
    const now = this.context.currentTime
    smooth(this.master.gain, patch.volume, now)
    for (const voice of this.voices.values()) {
      if (voice.released !== undefined) continue
      if (rebuild) {
        const old = voice.bank
        smooth(old.input.gain, 0, now)
        voice.bank = this.buildBank(voice, now, true)
        setTimeout(() => this.disposeBank(old), 80)
      }
      this.updateBank(voice, now)
      voice.lfo.type = patch.lfo.wave
      smooth(voice.lfo.frequency, patch.lfo.rate, now)
      this.connectModulation(voice, now, rebuild)
    }
  }
  noteOn(id: string, midi: number) {
    if (this.disposed) return
    const existing = this.voices.get(id)
    if (existing?.released === undefined && existing) return
    if (existing) this.destroy(existing)
    // Include release tails in the allocation limit, stealing the oldest voice.
    if (this.voices.size >= 8) this.destroy(this.voices.values().next().value!)
    const ctx = this.context,
      now = ctx.currentTime
    const amp = ctx.createGain(),
      output = ctx.createGain(),
      lfo = ctx.createOscillator(),
      envSource = ctx.createConstantSource()
    output.gain.value = 1
    amp.connect(output).connect(this.master)
    const voice: Voice = {
      id,
      midi,
      amp,
      output,
      lfo,
      envSource,
      started: now,
      env: { ...this.patch.env },
      env2: { ...this.patch.env2 },
      mods: new Map(),
      bank: this.buildBank({ midi, amp }, now),
    }
    scheduleEnvelope(amp.gain, voice.env, now)
    scheduleEnvelope(envSource.offset, voice.env2, now)
    lfo.type = this.patch.lfo.wave
    lfo.frequency.value = this.patch.lfo.rate
    lfo.start(now)
    envSource.start(now)
    this.updateBank(voice, now)
    this.connectModulation(voice, now)
    this.voices.set(id, voice)
    this.lastVoice = voice
  }
  noteOff(id: string) {
    const voice = this.voices.get(id)
    if (!voice || voice.released !== undefined) return
    const now = this.context.currentTime
    voice.released = now
    scheduleRelease(voice.amp.gain, voice.env, voice.started, now)
    scheduleRelease(voice.envSource.offset, voice.env2, voice.started, now)
    voice.timer = setTimeout(
      () => this.destroy(voice),
      Math.max(voice.env.release, voice.env2.release) * 1000 + 30,
    )
  }
  private buildBank(voice: Pick<Voice, 'midi' | 'amp'>, now: number, crossfade = false): Bank {
    const ctx = this.context,
      p = this.patch
    const input = ctx.createGain()
    // The volume envelope shapes new notes. Only crossfade a live source swap.
    if (crossfade) {
      input.gain.setValueAtTime(0, now)
      smooth(input.gain, 1, now)
    }
    input.connect(voice.amp)
    const filters = p.filters.map((settings) => {
      const filter = ctx.createBiquadFilter()
      filter.type = settings.type
      filter.frequency.value = Math.min(settings.cutoff, ctx.sampleRate * 0.45)
      filter.Q.value = settings.resonance
      return filter
    })
    const bank: Bank = {
      nodes: [input, ...filters],
      sources: [],
      params: new Map(),
      oscillators: [],
      filters,
      input,
    }
    const destinations = filters.map((filter, i) => (p.filters[i].enabled ? filter : null))
    const f2 = destinations[1] ?? input
    if (destinations[1]) destinations[1].connect(input)
    const f1 = destinations[0] ?? (p.routing === 'series' ? f2 : input)
    if (destinations[0]) destinations[0].connect(p.routing === 'series' ? f2 : input)
    filters.forEach((f, i) => {
      bank.params.set(`f${i}.cutoff` as Target, [f.detune])
      bank.params.set(`f${i}.resonance` as Target, [f.Q])
    })
    p.oscillators.forEach((o, i) => {
      const oscillators: OscillatorNode[] = []
      bank.oscillators.push(oscillators)
      if (!o.enabled) return
      const level = ctx.createGain()
      level.gain.value = o.level / 3
      bank.nodes.push(level)
      level.connect(o.route === 'bypass' ? input : o.route === 'f1' ? f1 : f2)
      bank.params.set(`o${i}.level` as Target, [level.gain])
      for (const offset of unisonOffsets(o.voices, o.detune)) {
        const osc = ctx.createOscillator(),
          normalization = ctx.createGain()
        if (isTable(o.wave)) {
          try {
            if (!this.tables.has(o.wave)) this.tables.set(o.wave, createTable(ctx, o.wave))
            const table = this.tables.get(o.wave)
            if (table) osc.setPeriodicWave(table)
            else osc.type = 'triangle'
          } catch {
            this.tables.set(o.wave, null)
            osc.type = 'triangle'
          }
        } else {
          osc.type = o.wave
        }
        osc.frequency.value = frequency(voice.midi + o.pitch)
        osc.detune.value = o.fine + offset
        normalization.gain.value = 1 / o.voices
        osc.connect(normalization).connect(level)
        osc.start(now)
        oscillators.push(osc)
        bank.sources.push(osc)
        bank.nodes.push(osc, normalization)
      }
      bank.params.set(
        `o${i}.pitch` as Target,
        oscillators.map((osc) => osc.detune),
      )
    })
    if (p.sub.enabled) {
      const oscillator = ctx.createOscillator()
      const level = ctx.createGain()
      level.gain.value = p.sub.level / 3
      this.setSubWave(oscillator)
      oscillator.frequency.value = frequency(voice.midi + p.sub.octave * 12)
      oscillator.connect(level).connect(p.sub.directOut ? input : p.sub.route === 'f1' ? f1 : f2)
      oscillator.start(now)
      bank.sub = { oscillator, level }
      bank.sources.push(oscillator)
      bank.nodes.push(oscillator, level)
    }
    return bank
  }
  private setSubWave(oscillator: OscillatorNode) {
    const wave = this.patch.sub.wave
    if (wave === 'rounded-sine' || wave === 'pulse') {
      let periodicWave = this.subWaves.get(wave)
      if (!periodicWave) {
        const { real, imag } = subHarmonics(wave)
        periodicWave = this.context.createPeriodicWave(real, imag)
        this.subWaves.set(wave, periodicWave)
      }
      oscillator.setPeriodicWave(periodicWave)
    } else {
      oscillator.type = wave
    }
  }
  private updateBank(voice: Voice, now: number) {
    const p = this.patch,
      bank = voice.bank
    bank.filters.forEach((f, i) => {
      f.type = p.filters[i].type
      smooth(f.frequency, Math.min(p.filters[i].cutoff, this.context.sampleRate * 0.45), now)
      smooth(f.Q, p.filters[i].resonance, now)
    })
    bank.oscillators.forEach((oscs, i) => {
      const o = p.oscillators[i],
        offsets = unisonOffsets(o.voices, o.detune)
      oscs.forEach((osc, n) => {
        smooth(osc.frequency, frequency(voice.midi + o.pitch), now)
        smooth(osc.detune, o.fine + offsets[n], now)
      })
      for (const param of bank.params.get(`o${i}.level` as Target) ?? []) smooth(param, o.level / 3, now)
    })
    if (bank.sub) {
      this.setSubWave(bank.sub.oscillator)
      smooth(bank.sub.oscillator.frequency, frequency(voice.midi + p.sub.octave * 12), now)
      smooth(bank.sub.level.gain, p.sub.level / 3, now)
    }
  }
  private connectModulation(voice: Voice, now: number, rebuild = false) {
    const desired = new Set(this.patch.routes.map((r) => `${r.source}:${r.target}`))
    for (const [key, mod] of voice.mods) {
      if (!rebuild && desired.has(key)) continue
      smooth(mod.gain.gain, 0, now)
      setTimeout(() => {
        try {
          mod.source.disconnect(mod.gain)
        } catch {
          /* The voice may already be disposed. */
        }
        mod.gain.disconnect()
      }, 80)
      voice.mods.delete(key)
    }
    for (const connection of this.patch.routes) {
      const targets =
        connection.target === 'volume'
          ? [voice.output.gain]
          : (voice.bank.params.get(connection.target) ?? [])
      if (!targets.length) continue
      const key = `${connection.source}:${connection.target}`
      let mod = voice.mods.get(key)
      if (!mod) {
        const gain = this.context.createGain()
        gain.gain.setValueAtTime(0, now)
        const source = connection.source === 'lfo' ? voice.lfo : voice.envSource
        source.connect(gain)
        targets.forEach((param) => gain.connect(param))
        mod = { gain, source }
        voice.mods.set(key, mod)
      }
      const info = TARGETS.find((t) => t.id === connection.target)!
      const normalization = connection.target.endsWith('.level') ? 1 / 3 : 1
      // Keep existing connections alive when turning knobs or renaming a sound.
      smooth(mod.gain.gain, connection.amount * info.scale * normalization, now)
    }
  }
  private disposeBank(bank: Bank) {
    bank.sources.forEach((s) => {
      try {
        s.stop()
      } catch {
        /* Already stopped. */
      }
    })
    bank.nodes.forEach((n) => n.disconnect())
  }
  private destroy(voice: Voice) {
    if (voice.timer) clearTimeout(voice.timer)
    // Fade before disposal, including stolen voices and Stop sound.
    const now = this.context.currentTime
    voice.output.gain.cancelScheduledValues(now)
    voice.output.gain.setTargetAtTime(0, now, 0.003)
    if (this.voices.get(voice.id) === voice) this.voices.delete(voice.id)
    setTimeout(() => {
      this.disposeBank(voice.bank)
      voice.mods.forEach((mod) => mod.gain.disconnect())
      try {
        voice.lfo.stop()
        voice.envSource.stop()
      } catch {
        /* Context may already be closed. */
      }
      voice.lfo.disconnect()
      voice.envSource.disconnect()
      voice.amp.disconnect()
      voice.output.disconnect()
    }, 30)
  }
  stop() {
    for (const voice of [...this.voices.values()]) this.destroy(voice)
    this.lastVoice = undefined
  }
  dispose() {
    if (this.disposed) return
    this.stop()
    this.disposed = true
    setTimeout(() => {
      this.master.disconnect()
      this.limiter.disconnect()
      this.ceiling.disconnect()
      this.analyser.disconnect()
      void this.context.close()
    }, 100)
  }
}
