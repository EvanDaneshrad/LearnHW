import { useState } from 'react'
import { Knob } from './controls'
import type { Target } from './model'

export function PitchKnob({ label, value, target, onChange }: {
  label: string
  value: number
  target: Target
  onChange: (pitch: number) => void
}) {
  const [unit, setUnit] = useState('st')
  const semitonesPerUnit = unit === 'oct' ? 12 : 1

  return (
    <Knob
      label={label}
      value={value / semitonesPerUnit}
      min={-24 / semitonesPerUnit}
      max={24 / semitonesPerUnit}
      step={1}
      rangeStep={unit === 'oct' ? 250 : 1}
      displayDecimals={unit === 'oct' ? 3 : 0}
      unit={unit}
      unitOptions={[
        { value: 'st', label: 'Semitones (st)' },
        { value: 'oct', label: 'Octaves (oct)' },
      ]}
      onUnitChange={setUnit}
      target={target}
      onChange={(pitch) => onChange(pitch * semitonesPerUnit)}
    />
  )
}
