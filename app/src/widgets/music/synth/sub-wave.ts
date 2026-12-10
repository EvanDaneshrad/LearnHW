import type { SubWave } from './model'

export function subSample(wave: SubWave, phase: number) {
  switch (wave) {
    case 'sine': return Math.sin(phase * Math.PI * 2)
    case 'rounded-sine': return (Math.sin(phase * Math.PI * 2) + 0.15 * Math.sin(phase * Math.PI * 6)) / ((29 / 30) * Math.sqrt(29 / 36))
    case 'triangle': return 1 - 4 * Math.abs(phase - 0.5)
    case 'sawtooth': return 2 * phase - 1
    case 'square': return phase < 0.5 ? 1 : -1
    case 'pulse': return phase < 0.25 ? 1 : -1 / 3
  }
}

export function subHarmonics(wave: 'rounded-sine' | 'pulse') {
  const real = new Float32Array(65)
  const imag = new Float32Array(65)
  if (wave === 'rounded-sine') {
    imag[1] = 1
    imag[3] = 0.15
  } else {
    // A fixed 25% pulse, with the DC component removed.
    for (let n = 1; n < real.length; n++) {
      real[n] = 2 * Math.sin(n * Math.PI / 2) / (n * Math.PI)
      imag[n] = 2 * (1 - Math.cos(n * Math.PI / 2)) / (n * Math.PI)
    }
  }
  return { real, imag }
}
