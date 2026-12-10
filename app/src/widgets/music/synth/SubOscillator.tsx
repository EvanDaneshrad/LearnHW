import { Knob } from './controls'
import { SUB_WAVES, type SubOscillator as SubSettings } from './model'
import { subSample } from './sub-wave'

const labels = {
  sine: 'Sine',
  'rounded-sine': 'Rounded sine',
  triangle: 'Triangle',
  sawtooth: 'Saw',
  square: 'Square',
  pulse: 'Pulse',
}

export function SubOscillator({ value, onChange }: {
  value: SubSettings
  onChange: (values: Partial<SubSettings>) => void
}) {
  return (
    <>
      <div className="sy-osc-top">
        <label className="sy-enable">
          <input type="checkbox" aria-label="Sub oscillator enabled" checked={value.enabled}
            onChange={(e) => onChange({ enabled: e.target.checked })} />
          Enabled
        </label>
        <label className="sy-enable">
          <input type="checkbox" aria-label="Sub Direct Out" checked={value.directOut}
            onChange={(e) => onChange({ directOut: e.target.checked })} />
          Direct Out
        </label>
        <label>
          Send to
          <select aria-label="Sub filter destination" value={value.route} disabled={value.directOut}
            onChange={(e) => onChange({ route: e.target.value as SubSettings['route'] })}>
            <option value="f1">Filter 1</option>
            <option value="f2">Filter 2</option>
          </select>
        </label>
      </div>
      <div className={value.enabled ? '' : 'sy-module-muted'}>
        <div className="sy-wave-options sy-sub-waves" role="group" aria-label="Sub waveform">
          {SUB_WAVES.map((wave) => (
            <button type="button" key={wave} aria-pressed={value.wave === wave}
              onClick={() => onChange({ wave })}>
              <svg viewBox="0 0 80 30" aria-hidden="true">
                <path d={Array.from({ length: 81 }, (_, i) =>
                  `${i ? 'L' : 'M'}${i},${15 - subSample(wave, (i / 80) % 1) * 10}`,
                ).join(' ')} />
              </svg>
              <span>{labels[wave]}</span>
            </button>
          ))}
        </div>
        <div className="sy-controls">
          <Knob label="Sub level" value={value.level} min={0} max={1} multiplier={100} unit="%"
            onChange={(level) => onChange({ level })} />
          <Knob label="Sub octave" value={value.octave} min={-4} max={2} step={1} rangeStep={1000 / 6} unit="oct"
            onChange={(octave) => onChange({ octave })} />
        </div>
      </div>
      <p className="sy-caption">
        One voice per note, following the played key and volume envelope. Direct Out skips both filters;
        the volume envelope and master volume still apply.
      </p>
    </>
  )
}
