import spectra from './akwf.json'

// Adventure Kid Waveforms by Kristoffer Ekstrand (public domain), also used
// by Strudel: https://strudel.cc/learn/synths/#wavetable-synthesis
// https://github.com/KristofferKarlAxelEkstrand/AKWF-FREE/tree/8de90bf94376670947369e69de0af6b9fbd19286/AKWF--Surge/AKWF-512
// Keys identify the AKWF_<key>.wav source. Store harmonics 1–64 as cosine
// and sine coefficients, with DC removed and RMS targeted at 0.48 (peak ≤ 0.96).
export const TABLES = {
  epiano_0003: 'Electric piano',
  ebass_0002: 'Electric bass',
  pluckalgo_0004: 'Plucked string',
  eorgan_0003: 'Organ',
  flute_0001: 'Flute',
  cello_0003: 'Cello',
  hvoice_0004: 'Voice',
  fmsynth_0001: 'FM bell',
} satisfies Record<keyof typeof spectra, string>

export type Wavetable = keyof typeof TABLES
export const tableIds = Object.keys(TABLES) as Wavetable[]
export function isTable(wave: string): wave is Wavetable {
  return Object.hasOwn(TABLES, wave)
}

export function createTable(context: BaseAudioContext, wave: Wavetable) {
  const { real, imag } = spectra[wave]
  return context.createPeriodicWave(Float32Array.from(real), Float32Array.from(imag), {
    disableNormalization: true,
  })
}

export function tableSample(wave: Wavetable, phase: number) {
  const { real, imag } = spectra[wave]
  let value = 0
  for (let n = 1; n < real.length; n++) {
    const angle = 2 * Math.PI * n * phase
    value += real[n] * Math.cos(angle) + imag[n] * Math.sin(angle)
  }
  return value
}
