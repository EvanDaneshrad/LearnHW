import { useEffect, useId, useRef, type PointerEvent } from 'react'
import { clamp, type Filter } from './model'

const LEFT = 12
const RIGHT = 308
const TOP = 12
const BOTTOM = 132
const frequencyX = (frequency: number) => LEFT + Math.log(frequency / 20) / Math.log(1000) * (RIGHT - LEFT)

export function FilterResponse({ value, label, onCutoffChange }: {
  value: Filter
  label: string
  onCutoffChange: (cutoff: number) => void
}) {
  const id = useId()
  const curve = useRef<SVGPathElement>(null)
  const fill = useRef<SVGPathElement>(null)
  const analyzer = useRef<BiquadFilterNode | null>(null)

  function moveCutoff(e: PointerEvent<SVGSVGElement>) {
    const bounds = e.currentTarget.getBoundingClientRect()
    if (!bounds.width) return
    const x = (e.clientX - bounds.left) / bounds.width * 320
    onCutoffChange(Math.round(clamp(20 * 1000 ** ((x - LEFT) / (RIGHT - LEFT)), 20, 18000)))
  }

  useEffect(() => {
    // An offline node measures the same filter family as the audio engine without starting audio.
    if (!analyzer.current) {
      const context = new OfflineAudioContext(1, 1, 48000)
      analyzer.current = context.createBiquadFilter()
    }
    const node = analyzer.current
    node.type = value.type
    node.frequency.value = value.cutoff
    node.Q.value = value.resonance
    const frequencies = Float32Array.from({ length: 240 }, (_, i) => 20 * 1000 ** (i / 239))
    const magnitudes = new Float32Array(frequencies.length)
    node.getFrequencyResponse(frequencies, magnitudes, new Float32Array(frequencies.length))
    const points = Array.from(magnitudes, (magnitude, i) => {
      const db = value.enabled ? 20 * Math.log10(Math.max(magnitude, 1e-6)) : 0
      const y = TOP + (18 - clamp(db, -48, 18)) / 66 * (BOTTOM - TOP)
      return `${i ? 'L' : 'M'}${frequencyX(frequencies[i]).toFixed(2)},${y.toFixed(2)}`
    }).join(' ')
    curve.current?.setAttribute('d', points)
    fill.current?.setAttribute('d', `${points}L${RIGHT},${BOTTOM}L${LEFT},${BOTTOM}Z`)
  }, [value.type, value.cutoff, value.resonance, value.enabled])

  return (
    <div className="sy-filter-visual">
      <svg
        className="sy-filter-response"
        viewBox="0 0 320 140"
        preserveAspectRatio="none"
        role="slider"
        tabIndex={0}
        aria-label={`${label} cutoff`}
        aria-describedby={id}
        aria-valuemin={20}
        aria-valuemax={18000}
        aria-valuenow={value.cutoff}
        aria-valuetext={`${value.cutoff} Hz`}
        aria-orientation="horizontal"
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return
          e.preventDefault()
          e.currentTarget.focus({ preventScroll: true })
          e.currentTarget.setPointerCapture(e.pointerId)
          moveCutoff(e)
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) moveCutoff(e)
        }}
        onPointerUp={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            moveCutoff(e)
            e.currentTarget.releasePointerCapture(e.pointerId)
          }
        }}
        onPointerCancel={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
        }}
        onKeyDown={(e) => {
          let cutoff: number
          switch (e.key) {
            case 'ArrowRight':
            case 'ArrowUp':
              cutoff = value.cutoff * 2 ** (1 / 12)
              break
            case 'ArrowLeft':
            case 'ArrowDown':
              cutoff = value.cutoff / 2 ** (1 / 12)
              break
            case 'Home':
              cutoff = 20
              break
            case 'End':
              cutoff = 18000
              break
            default:
              return
          }
          e.preventDefault()
          e.stopPropagation()
          onCutoffChange(Math.round(clamp(cutoff, 20, 18000)))
        }}
      >
        <title id={id}>{label}: {value.enabled ? `${value.type}, cutoff ${value.cutoff} Hz, resonance ${value.resonance}` : 'bypassed'}</title>
        {[100, 1000, 10000].map((frequency) => (
          <line key={frequency} className="sy-filter-grid" x1={frequencyX(frequency)} x2={frequencyX(frequency)} y1={TOP} y2={BOTTOM} />
        ))}
        {[0, -24, -48].map((db) => (
          <line key={db} className="sy-filter-grid" x1={LEFT} x2={RIGHT} y1={TOP + (18 - db) / 66 * (BOTTOM - TOP)} y2={TOP + (18 - db) / 66 * (BOTTOM - TOP)} />
        ))}
        <path ref={fill} className="sy-filter-fill" />
        <path ref={curve} className="sy-filter-curve" />
        <line className="sy-filter-cutoff-line" x1={frequencyX(value.cutoff)} x2={frequencyX(value.cutoff)} y1={TOP} y2={BOTTOM} />
        <circle className="sy-filter-cutoff-handle" cx={frequencyX(value.cutoff)} cy={TOP + 8} r={5} />
      </svg>
      <div className="sy-filter-axis" aria-hidden="true">
        <span>20 Hz</span><span>1 kHz</span><span>20 kHz</span>
      </div>
    </div>
  )
}
