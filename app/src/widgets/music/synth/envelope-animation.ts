import { clamp, type Envelope } from './model'

export const ENVELOPE_HOLD = 0.8

// The editor shows an idealized ADSR shape, with release beginning at sustain.
// Map the sounding note's stage progress onto that shape, rather than mixing
// its actual amplitude (which can differ on early release) with schematic time.
export function envelopeMarker(
  displayed: Envelope,
  played: Envelope,
  time: number,
  releaseAt?: number,
): { time: number; level: number } {
  if (releaseAt !== undefined && time >= releaseAt) {
    const progress = clamp((time - releaseAt) / played.release, 0, 1)
    return {
      time: displayed.attack + displayed.decay + ENVELOPE_HOLD + progress * displayed.release,
      level: displayed.sustain * (1 - progress),
    }
  }
  if (time < played.attack) {
    const progress = clamp(time / played.attack, 0, 1)
    return { time: progress * displayed.attack, level: progress }
  }
  if (time < played.attack + played.decay) {
    const progress = (time - played.attack) / played.decay
    return {
      time: displayed.attack + progress * displayed.decay,
      level: 1 - progress * (1 - displayed.sustain),
    }
  }
  return {
    time: displayed.attack + displayed.decay + Math.min(time - played.attack - played.decay, ENVELOPE_HOLD - 0.1),
    level: displayed.sustain,
  }
}
