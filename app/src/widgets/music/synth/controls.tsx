import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from 'react'
import { WAVES, clamp, type Envelope, type Source, type Target, type Wave } from './model'
import { ENVELOPE_HOLD, envelopeMarker } from './envelope-animation'
import type { SynthEngine } from './engine'
import { ConnectionMenu } from './ConnectionMenu'

export const RoutingContext = createContext<{
  advanced: boolean
  armed: Source | null
  connect: (source: Source, target: Target) => void
  sources: (target: Target) => Source[]
  disconnect: (source: Source, target: Target) => void
}>({ advanced: false, armed: null, connect: () => {}, sources: () => [], disconnect: () => {} })
export function Help({ topic, onHelp }: { topic: string; onHelp: (topic: string) => void }) {
  const label = topic === 'adsr' ? 'ADSR' : topic === 'lfo' ? 'LFOs' : topic
  return (
    <button
      type="button"
      className="sy-help"
      onClick={() => onHelp(topic)}
      aria-label={`Learn about ${topic}`}
    >
      Learn about {label}
    </button>
  )
}
interface KnobProps {
  label: string
  displayLabel?: string
  appearance?: 'knob' | 'horizontal' | 'vertical'
  value: number
  min: number
  max: number
  step?: number
  rangeStep?: number
  unit?: string
  unitOptions?: { value: string; label: string }[]
  onUnitChange?: (unit: string) => void
  multiplier?: number
  displayDecimals?: number
  log?: boolean
  onChange: (n: number) => void
  target?: Target
}
export function Knob({
  label,
  displayLabel,
  appearance = 'knob',
  value,
  min,
  max,
  step = 0.01,
  rangeStep = 1,
  unit = '',
  unitOptions,
  onUnitChange,
  multiplier = 1,
  displayDecimals,
  log,
  onChange,
  target,
}: KnobProps) {
  const id = useId(),
    [draft, setDraft] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [menu, setMenu] = useState<{ x: number; y: number; trigger: HTMLElement } | null>(null)
  const drag = useRef<{ y: number; position: number } | null>(null)
  const routing = useContext(RoutingContext)
  const position = log ? Math.log(value / min) / Math.log(max / min) : (value - min) / (max - min)
  const decimals = displayDecimals ?? (step * multiplier < 1 ? (step * multiplier < 0.1 ? 3 : 1) : 0)
  const set = (n: number) => {
    if (Number.isFinite(n)) onChange(clamp(Math.round(n / step) * step, min, max))
  }
  const fromPosition = (p: number) => (log ? min * (max / min) ** p : min + p * (max - min))
  function down(e: PointerEvent<HTMLInputElement>) {
    if (e.button !== 0) return
    e.preventDefault()
    e.currentTarget.focus()
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { y: e.clientY, position }
  }
  const sources = target ? routing.sources(target) : []
  const connections = sources.length
  return (
    <div
      className={`sy-knob-field${appearance !== 'knob' ? ` sy-slider-field sy-slider-field--${appearance}` : ''}${dragOver ? ' sy-drop-active' : ''}`}
      onContextMenu={(e) => {
        if (!target || !connections) return
        e.preventDefault()
        const trigger = e.target instanceof HTMLElement ? e.target : e.currentTarget
        const rect = trigger.getBoundingClientRect()
        setMenu({ x: e.clientX || rect.left, y: e.clientY || rect.bottom, trigger })
      }}
      onDragOver={(e) => {
        if (target && routing.advanced) {
          e.preventDefault()
          setDragOver(true)
        }
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragOver(false)
        const source = e.dataTransfer.getData('application/x-synth-source')
        if (target && routing.advanced && (source === 'lfo' || source === 'env2'))
          routing.connect(source, target)
      }}
    >
      <label htmlFor={id} className="sy-control-label">
        {displayLabel ?? label}
      </label>
      <div className={appearance === 'knob' ? 'sy-knob' : 'sy-filter-slider'}>
        {appearance === 'knob' && <svg viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="32" r="25" className="sy-knob-ring" />
          <circle cx="32" cy="32" r="19" className="sy-knob-body" />
          <line
            x1="32"
            y1="17"
            x2="32"
            y2="26"
            transform={`rotate(${-135 + clamp(position, 0, 1) * 270} 32 32)`}
          />
        </svg>}
        <input
          id={id}
          type="range"
          min={0}
          max={1000}
          step={rangeStep}
          value={Math.round(position * 1000)}
          aria-label={label}
          aria-orientation={appearance === 'vertical' ? 'vertical' : 'horizontal'}
          aria-valuetext={`${(value * multiplier).toFixed(decimals)} ${unit}`}
          onChange={(e) => set(fromPosition(Number(e.target.value) / 1000))}
          onPointerDown={appearance === 'knob' ? down : undefined}
          onPointerMove={(e) => {
            if (drag.current)
              set(fromPosition(clamp(drag.current.position + (drag.current.y - e.clientY) / 160, 0, 1)))
          }}
          onPointerUp={() => {
            drag.current = null
          }}
          onPointerCancel={() => {
            drag.current = null
          }}
          onLostPointerCapture={() => {
            drag.current = null
          }}
        />
      </div>
      <div className="sy-number">
        <input
          type="number"
          aria-label={`${label} numerical value`}
          min={min * multiplier}
          max={max * multiplier}
          step={step * multiplier}
          value={draft ?? Number((value * multiplier).toFixed(decimals))}
          onChange={(e) => setDraft(e.target.value)}
          onFocus={(e) => e.currentTarget.select()}
          onBlur={() => {
            if (draft !== null && draft.trim()) set(Number(draft) / multiplier)
            setDraft(null)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
            if (e.key === 'Escape') {
              setDraft(null)
              e.currentTarget.blur()
            }
          }}
        />
        {unitOptions && onUnitChange ? (
          <span className="sy-unit-picker">
            <span aria-hidden="true">{unit} ▾</span>
            <select
              aria-label={`${label} units`}
              title="Choose pitch units"
              value={unit}
              onChange={(e) => onUnitChange(e.target.value)}
            >
              {unitOptions.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </span>
        ) : <span>{unit}</span>}
      </div>
      {target && routing.advanced && (
        <button
          type="button"
          className={`sy-route-target${connections ? ' sy-connected' : ''}`}
          disabled={!routing.armed && !connections}
          title={connections ? 'Right-click to remove an LFO or envelope connection' : undefined}
          onClick={() => {
            if (routing.armed) routing.connect(routing.armed, target)
          }}
          aria-label={`Connect ${routing.armed ?? 'a source'} to ${label}`}
        >
          {connections
            ? `${connections} connection${connections > 1 ? 's' : ''}`
            : routing.armed
              ? `Connect ${routing.armed === 'lfo' ? 'LFO' : 'ENV 2'}`
              : 'Drop source here'}
        </button>
      )}
      {menu && target && connections > 0 && (
        <ConnectionMenu
          {...menu}
          label={label}
          sources={sources}
          onRemove={(source) => routing.disconnect(source, target)}
          onClose={() => setMenu(null)}
        />
      )}
    </div>
  )
}
export function wavePath(wave: Wave, width = 240, height = 70, cycles = 2) {
  const points = Array.from({ length: 241 }, (_, i) => {
    const phase = ((i / 240) * cycles) % 1
    const value =
      wave === 'sine'
        ? Math.sin(phase * Math.PI * 2)
        : wave === 'triangle'
          ? 1 - 4 * Math.abs(phase - 0.5)
          : wave === 'sawtooth'
            ? 2 * phase - 1
            : phase < 0.5
              ? 1
              : -1
    return `${i ? 'L' : 'M'}${(i / 240) * width},${height / 2 - value * (height / 2 - 5)}`
  })
  return points.join(' ')
}
export function WavePicker({
  value,
  onChange,
  label,
}: {
  value: Wave
  onChange: (w: Wave) => void
  label: string
}) {
  return (
    <div className="sy-wave-options" role="group" aria-label={label}>
      {WAVES.map((w) => (
        <button type="button" key={w} aria-pressed={value === w} onClick={() => onChange(w)}>
          <svg viewBox="0 0 80 30" aria-hidden="true">
            <path d={wavePath(w, 80, 30, 1)} />
          </svg>
          <span>{w === 'sawtooth' ? 'Saw' : w[0].toUpperCase() + w.slice(1)}</span>
        </button>
      ))}
    </div>
  )
}
export function WaveSketch({ wave }: { wave: Wave }) {
  return (
    <svg className="sy-wave-sketch" viewBox="0 0 240 70" role="img" aria-label={`Idealized ${wave} waveform`}>
      <path className="sy-grid-line" d="M0 35H240M60 0V70M120 0V70M180 0V70" />
      <path d={wavePath(wave)} />
      <text x="4" y="66">
        Shape sketch
      </text>
    </svg>
  )
}

export function EnvelopeEditor({
  value,
  onChange,
  engine,
  secondary = false,
  label,
}: {
  value: Envelope
  onChange: (v: Envelope) => void
  engine?: SynthEngine
  secondary?: boolean
  label: string
}) {
  const svg = useRef<SVGSVGElement>(null),
    marker = useRef<SVGCircleElement>(null)
  const drag = useRef<{ key: keyof Envelope; total: number; start: Envelope } | null>(null)
  const total = value.attack + value.decay + ENVELOPE_HOLD + value.release
  const x = (seconds: number) => 24 + (seconds / total) * 552
  const attackX = x(value.attack),
    decayX = x(value.attack + value.decay),
    releaseX = x(value.attack + value.decay + ENVELOPE_HOLD)
  const sustainY = 105 - value.sustain * 88
  const d = `M24 105L${attackX} 17L${decayX} ${sustainY}L${releaseX} ${sustainY}L576 105`
  useEffect(() => {
    if (!engine || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let frame = 0
    function draw() {
      const voice = engine!.lastVoice,
        dot = marker.current
      if (voice && dot) {
        const env = secondary ? voice.env2 : voice.env,
          time = engine!.context.currentTime - voice.started
        const releaseAt = voice.released === undefined ? undefined : voice.released - voice.started
        const position = envelopeMarker(value, env, time, releaseAt)
        dot.setAttribute('cx', String(x(position.time)))
        dot.setAttribute('cy', String(105 - position.level * 88))
        dot.style.opacity = position.level > 0 ? '1' : '0'
      } else if (dot) dot.style.opacity = '0'
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [engine, secondary, value, total])
  function move(e: PointerEvent<SVGSVGElement>) {
    if (!drag.current || !svg.current) return
    const r = svg.current.getBoundingClientRect(),
      sx = ((e.clientX - r.left) / r.width) * 600,
      sy = ((e.clientY - r.top) / r.height) * 130
    const { key, start, total: initialTotal } = drag.current
    const seconds = ((sx - 24) / 552) * initialTotal
    const next = { ...start }
    if (key === 'attack') next.attack = clamp(seconds, 0.005, 4)
    if (key === 'decay') {
      next.decay = clamp(seconds - start.attack, 0.005, 4)
      next.sustain = clamp((105 - sy) / 88, 0, 1)
    }
    if (key === 'sustain') next.sustain = clamp((105 - sy) / 88, 0, 1)
    if (key === 'release') next.release = clamp(seconds - start.attack - start.decay - ENVELOPE_HOLD, 0.005, 5)
    onChange(next)
  }
  const handles: [keyof Envelope, number, number][] = [
    ['attack', attackX, 17],
    ['decay', decayX, sustainY],
    ['sustain', releaseX, sustainY],
    ['release', 576, 105],
  ]
  return (
    <>
      <svg
        ref={svg}
        className="sy-envelope"
        viewBox="0 0 600 130"
        role="group"
        aria-label={`${label} shape; use handles or controls below to edit`}
        onPointerMove={move}
        onPointerUp={() => {
          drag.current = null
        }}
        onPointerCancel={() => {
          drag.current = null
        }}
      >
        <path className="sy-grid-line" d="M24 17H576M24 61H576M24 105H576M162 8V112M300 8V112M438 8V112" />
        <path className="sy-env-fill" d={`${d}Z`} />
        <path className="sy-env-line" d={d} />
        {handles.map(([key, cx, cy]) => (
          <circle
            key={key}
            cx={cx}
            cy={cy}
            r="7"
            className="sy-env-handle"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              drag.current = { key, total, start: { ...value } }
            }}
          >
            <title>Drag {key}; numeric control below</title>
          </circle>
        ))}
        <circle ref={marker} r="6" className="sy-env-marker" style={{ opacity: 0 }} />
        <text x="24" y="126">
          Press
        </text>
        <text x={Math.min(releaseX, 500)} y="126">
          Release key
        </text>
      </svg>
      <div className="sy-controls sy-envelope-controls">
        {(['attack', 'decay', 'sustain', 'release'] as const).map((key) => (
          <Knob
            key={key}
            label={`${label} ${key}`}
            value={value[key]}
            min={key === 'sustain' ? 0 : 0.005}
            max={key === 'release' ? 5 : key === 'sustain' ? 1 : 4}
            step={key === 'sustain' ? 0.01 : 0.005}
            multiplier={key === 'sustain' ? 100 : 1}
            unit={key === 'sustain' ? '%' : 's'}
            onChange={(n) => onChange({ ...value, [key]: n })}
          />
        ))}
      </div>
      <p className="sy-caption">Envelope edits apply to the next note. Sustain lasts while you hold a key.</p>
    </>
  )
}
export function OutputWave({ engine }: { engine?: SynthEngine }) {
  const path = useRef<SVGPathElement>(null),
    label = useId()
  useEffect(() => {
    if (!engine) return
    let frame = 0,
      previous = 0
    const data = new Float32Array(engine.analyser.fftSize),
      reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    function draw(time: number) {
      if (time - previous > (reduced ? 500 : 40)) {
        previous = time
        engine!.analyser.getFloatTimeDomainData(data)
        let start = 0
        for (let i = 1; i < 600; i++)
          if (data[i - 1] < 0 && data[i] >= 0) {
            start = i
            break
          }
        let d = ''
        for (let i = 0; i < 360; i++) d += `${i ? 'L' : 'M'}${i * 2},${50 - data[start + i * 3] * 44}`
        path.current?.setAttribute('d', d)
      }
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [engine])
  return (
    <svg className="sy-output" viewBox="0 0 720 100" role="img" aria-labelledby={label}>
      <title id={label}>Live output waveform after filtering and volume shaping</title>
      <path className="sy-grid-line" d="M0 50H720M180 0V100M360 0V100M540 0V100" />
      <path ref={path} d="M0 50H720" />
    </svg>
  )
}
export const accentStyle = (color: string) => ({ '--sy-accent': color }) as CSSProperties
