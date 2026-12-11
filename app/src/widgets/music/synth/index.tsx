import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { SynthEngine } from './engine'
import { SongPlayer, type Song } from './song-player'
import { SONGS } from './songs'
import { FilterResponse } from './FilterResponse'
import { PitchKnob } from './PitchKnob'
import { SubOscillator } from './SubOscillator'
import {
  Knob,
  WavePicker,
  WaveSketch,
  EnvelopeEditor,
  OutputWave,
  Help,
  RoutingContext,
  accentStyle,
} from './controls'
import { ADVANCED_GUIDE, GUIDE, LESSONS } from './lessons'
import {
  DEFAULT_PATCH,
  LIBRARY_KEY,
  MAX_UNISON_VOICES,
  PRESETS,
  PRESET_OCTAVES,
  STORAGE_KEY,
  TARGETS,
  advancedSummary,
  clone,
  parsePatch,
  setConnection,
  simplify,
  type Filter,
  type Oscillator,
  type Patch,
  type Source,
  type Target,
} from './model'
import './synth.css'

type Tutorial = { advanced: boolean; step: number; backup: Patch; previousMode: boolean }
function readSession(): { patch: Patch; advanced: boolean; tutorial?: Tutorial } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { patch: clone(DEFAULT_PATCH), advanced: false }
    const value = JSON.parse(raw)
    const tutorial =
      value.tutorial &&
      typeof value.tutorial.advanced === 'boolean' &&
      Number.isInteger(value.tutorial.step) &&
      value.tutorial.step >= 0 &&
      value.tutorial.step < (value.tutorial.advanced ? ADVANCED_GUIDE : GUIDE).length
        ? {
            ...value.tutorial,
            backup: parsePatch(value.tutorial.backup),
            previousMode: Boolean(value.tutorial.previousMode),
          }
        : undefined
    return { patch: parsePatch(value.patch), advanced: Boolean(value.advanced), tutorial }
  } catch {
    return { patch: clone(DEFAULT_PATCH), advanced: false }
  }
}
function readLibrary(): Patch[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(LIBRARY_KEY) ?? '[]')
    return Array.isArray(value)
      ? value
          .flatMap((p) => {
            try {
              return [parsePatch(p)]
            } catch {
              return []
            }
          })
          .slice(0, 100)
      : []
  } catch {
    return []
  }
}
const SHORTCUTS: Record<string, number> = {
  KeyA: 0,
  KeyW: 1,
  KeyS: 2,
  KeyE: 3,
  KeyD: 4,
  KeyF: 5,
  KeyT: 6,
  KeyG: 7,
  KeyY: 8,
  KeyH: 9,
  KeyU: 10,
  KeyJ: 11,
  KeyK: 12,
  KeyI: 13,
  KeyL: 14,
  KeyO: 15,
  Semicolon: 16,
  Quote: 17,
  KeyP: 18,
}
const NOTE_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
const MIN_KEYBOARD_HEIGHT = 85
function keyboardHeightLimit() {
  return Math.max(MIN_KEYBOARD_HEIGHT, Math.min(600, Math.floor(window.innerHeight * 0.7 - 180)))
}
function Module({
  title,
  subtitle,
  topic,
  onHelp,
  children,
  color = 'var(--hw-secondary-blue)',
}: {
  title: string
  subtitle?: string
  topic: string
  onHelp: (t: string) => void
  children: ReactNode
  color?: string
}) {
  return (
    <section className="panel sy-module" style={accentStyle(color)}>
      <header className="sy-module-header">
        <div>
          <h2>{title}</h2>
          {subtitle && <p className="sy-sr">{subtitle}</p>}
        </div>
        <Help topic={topic} onHelp={onHelp} />
      </header>
      {children}
    </section>
  )
}
export default function SynthExplorer() {
  const [initial] = useState(readSession)
  const [patch, setPatch] = useState(initial.patch),
    patchRef = useRef(patch)
  const [advanced, setAdvanced] = useState(initial.advanced)
  const [activeOscillator, setActiveOscillator] = useState(0)
  const oscillatorTabs = useRef<(HTMLButtonElement | null)[]>([])
  const [activeFilter, setActiveFilter] = useState(0)
  const filterTabs = useRef<(HTMLButtonElement | null)[]>([])
  const [keyboardCollapsed, setKeyboardCollapsed] = useState(false)
  const [keyboardHeight, setKeyboardHeight] = useState(80)
  const [maxKeyboardHeight, setMaxKeyboardHeight] = useState(keyboardHeightLimit)
  const keyboardDrag = useRef<{ pointerId: number; y: number; height: number } | null>(null)
  const [tutorial, setTutorial] = useState<Tutorial | undefined>(initial.tutorial)
  const [library, setLibrary] = useState(readLibrary)
  const [help, setHelp] = useState<string | null>(null),
    [message, setMessage] = useState('Play a piano key to start. No audio plays automatically.')
  const [storageFailed, setStorageFailed] = useState(false)
  const [engine, setEngine] = useState<SynthEngine>(),
    engineRef = useRef<SynthEngine | undefined>(undefined)
  const [armed, setArmed] = useState<Source | null>(null)
  const [octave, setOctave] = useState(4)
  const [pressed, setPressed] = useState<number[]>([]),
    held = useRef(new Map<string, number>())
  const [selectedSong, setSelectedSong] = useState(SONGS[0]?.id ?? '')
  const [playingSong, setPlayingSong] = useState<string | null>(null)
  const songPlayer = useRef<SongPlayer | null>(null)
  const songRequest = useRef(0)
  const helpPanel = useRef<HTMLElement>(null)
  const helpTrigger = useRef<HTMLElement | null>(null)
  patchRef.current = patch
  function update(next: Patch | ((p: Patch) => Patch)) {
    setPatch(next)
  }
  const stopSong = useCallback(() => {
    songRequest.current++
    songPlayer.current?.stop()
    setPlayingSong(null)
  }, [])
  const panic = useCallback(() => {
    stopSong()
    held.current.clear()
    setPressed([])
    engineRef.current?.stop()
  }, [stopSong])
  function resizeKeyboard(height: number) {
    setKeyboardHeight(Math.max(MIN_KEYBOARD_HEIGHT, Math.min(keyboardHeightLimit(), height)))
  }
  useEffect(() => {
    const onResize = () => {
      const limit = keyboardHeightLimit()
      setMaxKeyboardHeight(limit)
      setKeyboardHeight((height) => Math.min(height, limit))
    }
    onResize()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  function load(next: Patch) {
    panic()
    update(clone(next))
    setMessage(`Loaded ${next.name}.`)
  }
  function osc(i: number, values: Partial<Oscillator>) {
    update((p) => ({ ...p, oscillators: p.oscillators.map((o, n) => (n === i ? { ...o, ...values } : o)) }))
  }
  function filter(i: number, values: Partial<Filter>) {
    update((p) => ({ ...p, filters: p.filters.map((f, n) => (n === i ? { ...f, ...values } : f)) }))
  }
  async function play(id: string, midi: number) {
    if (held.current.has(id)) return
    held.current.set(id, midi)
    setPressed([...held.current.values()])
    try {
      if (!engineRef.current) {
        const next = new SynthEngine(patchRef.current)
        engineRef.current = next
        setEngine(next)
      }
      const current = engineRef.current
      await current.resume()
      if (held.current.get(id) === midi) {
        current.noteOn(id, midi)
        if (!id.startsWith('song:')) setMessage('Audio ready. Shape your sound while you play.')
      }
    } catch {
      held.current.delete(id)
      setPressed([...held.current.values()])
      setMessage('Audio could not start. Check browser audio permissions and try a piano key again.')
    }
  }
  function release(id: string) {
    held.current.delete(id)
    setPressed([...held.current.values()])
    engineRef.current?.noteOff(id)
  }
  async function startSong(song: Song) {
    stopSong()
    const request = songRequest.current
    setPlayingSong(song.id)
    try {
      if (!engineRef.current) {
        const next = new SynthEngine(patchRef.current)
        engineRef.current = next
        setEngine(next)
      }
      await engineRef.current.resume()
      if (songRequest.current !== request) return
      const player = songPlayer.current ?? new SongPlayer(
        (id, midi) => { void play(id, midi) },
        release,
      )
      songPlayer.current = player
      setMessage(`Playing ${song.name}. Change the sound controls as you listen.`)
      player.start(song, () => {
        setPlayingSong(null)
        setMessage(`${song.name} finished.`)
      })
    } catch {
      if (songRequest.current !== request) return
      stopSong()
      setMessage('Audio could not start. Check browser audio permissions and try Play song again.')
    }
  }
  useEffect(() => {
    engineRef.current?.update(patch)
  }, [patch])
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          patch: { ...patch, name: patch.name.trim() || 'Untitled sound' },
          advanced,
          tutorial: tutorial
            ? {
                ...tutorial,
                backup: { ...tutorial.backup, name: tutorial.backup.name.trim() || 'Untitled sound' },
              }
            : undefined,
        }),
      )
      setStorageFailed(false)
    } catch {
      setStorageFailed(true)
    }
  }, [patch, advanced, tutorial])
  useEffect(() => {
    const onBlur = () => panic()
    const onVisibility = () => {
      if (document.hidden) panic()
    }
    window.addEventListener('blur', onBlur)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('blur', onBlur)
      document.removeEventListener('visibilitychange', onVisibility)
      panic()
      engineRef.current?.dispose()
      engineRef.current = undefined
    }
  }, [panic])
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.repeat ||
        (e.target instanceof HTMLElement &&
          e.target.closest(
            'input:not([type="range"]):not([type="checkbox"]),textarea,select,[contenteditable="true"]',
          ))
      )
        return
      const semitone = SHORTCUTS[e.code]
      if (semitone !== undefined) {
        e.preventDefault()
        void play(`key:${e.code}`, (octave + 1) * 12 + semitone)
      }
    }
    const up = (e: KeyboardEvent) => {
      if (SHORTCUTS[e.code] !== undefined) release(`key:${e.code}`)
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [octave])
  function explain(topic: string) {
    if (document.activeElement instanceof HTMLElement && !helpPanel.current?.contains(document.activeElement)) {
      helpTrigger.current = document.activeElement
    }
    setHelp(topic)
    requestAnimationFrame(() => helpPanel.current?.focus())
  }
  function connect(src: Source, dest: Target) {
    update((p) =>
      p.routes.some((r) => r.source === src && r.target === dest) ? p : setConnection(p, src, dest, 0.2),
    )
    setArmed(null)
    setMessage(
      `Connected ${src === 'lfo' ? 'LFO' : 'ENV 2'} to ${TARGETS.find((t) => t.id === dest)!.label}. View it in Modulation connections.`,
    )
  }
  function disconnect(src: Source, dest: Target) {
    update((p) => ({
      ...p,
      routes: p.routes.filter((r) => r.source !== src || r.target !== dest),
    }))
    setMessage(`Removed ${src === 'lfo' ? 'LFO' : 'ENV 2'} from ${TARGETS.find((t) => t.id === dest)!.label}.`)
  }
  function saveLibrary(next: Patch[]) {
    setLibrary(next)
    try {
      localStorage.setItem(LIBRARY_KEY, JSON.stringify(next))
      return true
    } catch {
      setStorageFailed(true)
      return false
    }
  }
  function save() {
    try {
      const valid = parsePatch(patch),
        existing = library.findIndex((p) => p.name === valid.name)
      if (existing === -1 && library.length >= 100) {
        setMessage('Your library has 100 sounds. Delete one before saving a new sound.')
        return
      }
      const next =
        existing === -1
          ? [...library, clone(valid)]
          : library.map((p, i) => (i === existing ? clone(valid) : p))
      const persisted = saveLibrary(next)
      setMessage(
        persisted
          ? `Saved ${valid.name} on this device${existing === -1 ? '.' : ' (replaced the saved sound with this name).'}`
          : 'Sound kept for this session. Browser storage is unavailable, so it will not be saved after you leave.',
      )
    } catch (error) {
      setMessage((error as Error).message)
    }
  }
  function startGuide(isAdvanced: boolean) {
    if (tutorial) return
    setTutorial({ advanced: isAdvanced, step: 0, backup: clone(patch), previousMode: advanced })
    setAdvanced(isAdvanced)
    load(isAdvanced ? PRESETS[4] : PRESETS[0])
  }
  function finishGuide(keep: boolean) {
    if (!tutorial) return
    if (!keep) {
      load(tutorial.backup)
      setAdvanced(tutorial.previousMode)
    }
    setTutorial(undefined)
    setMessage(keep ? 'Lesson sound kept. Give it a name and save it.' : 'Your original sound is restored.')
  }
  const selectedOscillator = activeOscillator === 3 && !advanced ? 0 : activeOscillator
  const selectedFilter = advanced ? activeFilter : 0
  const oscillatorTabItems = patch.oscillators.map((o, i) => ({ label: `OSC ${i + 1}`, enabled: o.enabled }))
  if (advanced) oscillatorTabItems.push({ label: 'Sub', enabled: patch.sub.enabled })
  const summary = advancedSummary(patch),
    lesson = help ? LESSONS[help] : null
  const guideSteps = tutorial?.advanced ? ADVANCED_GUIDE : GUIDE,
    guideStep = tutorial ? guideSteps[tutorial.step] : null
  const lfoRoute = patch.routes.find((r) => r.source === 'lfo')
  const customLfo =
    patch.routes.filter((r) => r.source === 'lfo').length > 1 ||
    Boolean(lfoRoute && !['o0.pitch', 'f0.cutoff', 'volume'].includes(lfoRoute.target))
  const whiteNotes = Array.from({ length: 24 }, (_, n) => n).filter((n) => ![1, 3, 6, 8, 10].includes(n % 12))
  function sourceButton(src: Source) {
    return (
      <button
        type="button"
        className="btn btn--outline sy-source"
        draggable
        aria-pressed={armed === src}
        onDragStart={(e) => {
          e.dataTransfer.setData('application/x-synth-source', src)
          e.dataTransfer.effectAllowed = 'link'
          setArmed(src)
        }}
        onDragEnd={() => setArmed(null)}
        onClick={() => setArmed((a) => (a === src ? null : src))}
      >
        {src === 'lfo' ? 'LFO' : 'ENV 2'} · drag or select
      </button>
    )
  }
  return (
    <main className="page sy-page sy-explorer">
      <div className="container container--wide">
        <section className="panel sy-hero">
          <div>
            <div className="eyebrow">Music · Sound design</div>
            <h1 className="h1">Synth Explorer</h1>
            <p>Make a sound that feels like you. Play a note, turn a knob, and hear what changes.</p>
          </div>
          <div className="sy-hero-actions">
            <button className="btn" disabled={Boolean(tutorial)} onClick={() => startGuide(false)}>
              Start beginner guide
            </button>
            <Link className="btn btn--outline" to="/music">
              All lessons
            </Link>
          </div>
        </section>
        <p className="sy-status" role="status">
          {message}
        </p>
        {storageFailed && (
          <p className="alert">
            Browser storage is unavailable. You can keep playing, but your sounds will only stay for this session.
          </p>
        )}
        {!advanced && summary.length > 0 && (
          <div className="sy-advanced-notice panel">
            <strong>Advanced settings are still shaping this sound.</strong>
            <p>{summary.join(' · ')}</p>
            <button className="btn btn--outline btn--sm" onClick={() => setAdvanced(true)}>
              Open advanced mode
            </button>{' '}
            <button className="btn btn--outline btn--sm" onClick={() => update(simplify)}>
              Reset advanced settings
            </button>
          </div>
        )}
        {advanced && !tutorial && (
          <p className="sy-caption">
            New to routing?{' '}
            <button className="sy-help" onClick={() => startGuide(true)}>
              Start advanced walkthrough
            </button>
          </p>
        )}
        {tutorial && guideStep && (
          <section className="panel sy-guide" aria-label="Guided lesson">
            <div className="sy-module-header">
              <div>
                <span className="eyebrow">
                  {tutorial.advanced ? 'Advanced walkthrough' : 'Beginner guide'} · {tutorial.step + 1} of{' '}
                  {guideSteps.length}
                </span>
                <h2>{guideStep.title}</h2>
              </div>
              <button className="sy-help" onClick={() => finishGuide(false)}>
                Exit and restore my sound
              </button>
            </div>
            <p>{guideStep.text}</p>
            <div className="sy-guide-actions">
              <button
                className="btn btn--outline btn--sm"
                disabled={tutorial.step === 0}
                onClick={() => {
                  const step = tutorial.step - 1
                  setTutorial({ ...tutorial, step })
                }}
              >
                Previous
              </button>
              <button className="sy-help" onClick={() => explain(guideStep.topic)}>
                Explain this feature
              </button>
              {tutorial.step < guideSteps.length - 1 && (
                <button
                  className="btn btn--sm"
                  onClick={() => {
                    const step = tutorial.step + 1
                    setTutorial({ ...tutorial, step })
                  }}
                >
                  Next step
                </button>
              )}
              <button className="btn btn--outline btn--sm" onClick={() => finishGuide(true)}>
                Keep lesson sound
              </button>
            </div>
          </section>
        )}
        <RoutingContext.Provider
          value={{
            advanced,
            armed,
            connect,
            sources: (t) => patch.routes.filter((r) => r.target === t).map((r) => r.source),
            disconnect,
          }}
        >
          <div className="sy-workspace">
            <div className="sy-sidebar">
              <aside className="panel sy-console" aria-label="Sound controls" hidden={Boolean(lesson)}>
                <h2>Sound controls</h2>
                <div className="sy-toolbar">
                  <label>
                    Mode
                    <select
                      aria-label="Mode"
                      value={advanced ? 'advanced' : 'beginner'}
                      onChange={(e) => {
                        setAdvanced(e.target.value === 'advanced')
                        setArmed(null)
                      }}
                    >
                      <option value="beginner">Beginner</option>
                      <option value="advanced">Advanced</option>
                    </select>
                  </label>
                  <label>
                    Starting sounds
                    <select
                      aria-label="Starting sounds"
                      value=""
                      onChange={(e) => {
                        if (e.target.value !== '') {
                          const preset = PRESETS[Number(e.target.value)]
                          load(preset)
                          setOctave(PRESET_OCTAVES[preset.name] ?? 4)
                        }
                      }}
                    >
                      <option value="" disabled>
                        Choose a preset
                      </option>
                      {PRESETS.map((p, i) => (
                        <option key={p.name} value={i}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="sy-name">
                    Sound name
                    <input
                      aria-label="Sound name"
                      value={patch.name}
                      maxLength={60}
                      onChange={(e) => update((p) => ({ ...p, name: e.target.value }))}
                    />
                  </label>
                  <button className="btn" onClick={save} disabled={Boolean(tutorial)}>
                    Save sound
                  </button>
                  <button
                    type="button"
                    className="btn btn--outline"
                    onClick={() => {
                      load(DEFAULT_PATCH)
                      setArmed(null)
                      setMessage('Sound controls reset to defaults.')
                    }}
                  >
                    Reset sound
                  </button>
                  <button
                    className="btn btn--outline"
                    onClick={() => {
                      panic()
                      setMessage('All notes stopped.')
                    }}
                  >
                    Stop sound
                  </button>
                </div>
                {SONGS.length > 0 && <section className="sy-song-player" aria-labelledby="sy-songs-title">
                  <div>
                    <h2 id="sy-songs-title">Example songs</h2>
                    <p className="sy-sr">Hear your current sound play a song. Turn knobs while it plays to hear the difference.</p>
                  </div>
                  <div className="sy-song-actions">
                    <label htmlFor="sy-song">Song</label>
                    <select id="sy-song" value={selectedSong} onChange={(e) => {
                      stopSong()
                      setSelectedSong(e.target.value)
                    }}>
                      {SONGS.map((song) => <option key={song.id} value={song.id}>{song.name}</option>)}
                    </select>
                    <button type="button" className="btn" onClick={() => {
                      const song = SONGS.find((entry) => entry.id === selectedSong)
                      if (song) void startSong(song)
                    }}>
                      {playingSong ? 'Restart song' : 'Play song'}
                    </button>
                    <button type="button" className="btn btn--outline" disabled={!playingSong} onClick={() => {
                      stopSong()
                      setMessage('Example song stopped.')
                    }}>Stop song</button>
                  </div>
                </section>}
                {library.length > 0 && (
                  <details className="sy-library">
                    <summary>My saved sounds ({library.length})</summary>
                    <div className="sy-saved-grid">
                      {library.map((p, i) => (
                        <div key={p.name}>
                          <span>{p.name}</span>
                          <button className="btn btn--outline btn--sm" onClick={() => load(p)}>
                            Load<span className="sy-sr"> {p.name}</span>
                          </button>
                          <button
                            className="sy-help"
                            onClick={() => {
                              saveLibrary(library.filter((_, n) => n !== i))
                              setMessage(`Deleted saved sound ${p.name}. The current working sound is unchanged.`)
                            }}
                          >
                            Delete<span className="sy-sr"> {p.name}</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  </details>
                )}
              </aside>
              {lesson && (
                <aside ref={helpPanel} tabIndex={-1} className="panel sy-help-panel" aria-label={lesson.title}>
                  <div className="sy-module-header">
                    <span className="eyebrow">Learn while you play</span>
                    <button className="sy-help" onClick={() => {
                      setHelp(null)
                      requestAnimationFrame(() => helpTrigger.current?.focus())
                    }}>
                      Close
                    </button>
                  </div>
                  <h2>{lesson.title}</h2>
                  <p>{lesson.short}</p>
                  <h3>Listen for</h3>
                  <p>{lesson.listen}</p>
                  <h3>Try this</h3>
                  <p>{lesson.experiment}</p>
                  <Link className="btn btn--outline" to={`/music/learn/${help}`}>
                    Open full lesson
                  </Link>
                  <p className="sy-caption">Your sound is remembered when you visit a lesson.</p>
                </aside>
              )}
            </div>

            <div className="sy-instrument">
              <div className="sy-left">
                <Module title="Oscillators" subtitle="The sound sources"
                  topic={selectedOscillator === 3 ? 'sub' : 'oscillators'} onHelp={explain}>
                  <div className="sy-osc-tabs" role="tablist" aria-label="Oscillators">
                    {oscillatorTabItems.map((o, i) => (
                      <button
                        key={i}
                        ref={(element) => { oscillatorTabs.current[i] = element }}
                        type="button"
                        role="tab"
                        id={`sy-osc-tab-${i}`}
                        aria-controls={`sy-osc-panel-${i}`}
                        aria-selected={selectedOscillator === i}
                        tabIndex={selectedOscillator === i ? 0 : -1}
                        onClick={() => setActiveOscillator(i)}
                        onKeyDown={(event) => {
                          const count = oscillatorTabItems.length
                          const next = event.key === 'ArrowRight' ? (i + 1) % count
                            : event.key === 'ArrowLeft' ? (i + count - 1) % count
                            : event.key === 'Home' ? 0
                            : event.key === 'End' ? count - 1 : null
                          if (next === null) return
                          event.preventDefault()
                          setActiveOscillator(next)
                          oscillatorTabs.current[next]?.focus()
                        }}
                      >
                        <span>{o.label}</span>
                        <span className="sy-osc-tab-status">{o.enabled ? 'On' : 'Off'}</span>
                      </button>
                    ))}
                  </div>
                  {patch.oscillators.map((o, i) => (
                    <div
                      key={i}
                      role="tabpanel"
                      id={`sy-osc-panel-${i}`}
                      aria-labelledby={`sy-osc-tab-${i}`}
                      hidden={selectedOscillator !== i}
                    >
                      <div className="sy-osc-top">
                        <label className="sy-enable">
                          <input
                            type="checkbox"
                            aria-label={`Oscillator ${i + 1} enabled`}
                            checked={o.enabled}
                            onChange={(e) => osc(i, { enabled: e.target.checked })}
                          />
                          Enabled
                        </label>
                        <Help topic="waveforms" onHelp={explain} />
                        {advanced && (
                          <label>
                            Send to
                            <select
                              aria-label={`Oscillator ${i + 1} filter destination`}
                              value={o.route}
                              onChange={(e) => osc(i, { route: e.target.value as Oscillator['route'] })}
                            >
                              <option value="f1">Filter 1</option>
                              <option value="f2">Filter 2</option>
                              <option value="bypass">Bypass filters</option>
                            </select>
                          </label>
                        )}
                      </div>
                      <div className={o.enabled ? '' : 'sy-module-muted'}>
                        <div className="sy-osc-shape">
                          <WaveSketch wave={o.wave} />
                          <WavePicker
                            value={o.wave}
                            onChange={(wave) => osc(i, { wave })}
                            label={`Oscillator ${i + 1} waveform`}
                          />
                        </div>
                        <div className="sy-controls">
                          <Knob
                            label={`OSC ${i + 1} level`}
                            value={o.level}
                            min={0}
                            max={1}
                            multiplier={100}
                            unit="%"
                            target={`o${i}.level` as Target}
                            onChange={(level) => osc(i, { level })}
                          />
                          <PitchKnob
                            label={`OSC ${i + 1} pitch`}
                            value={o.pitch}
                            target={`o${i}.pitch` as Target}
                            onChange={(pitch) => osc(i, { pitch })}
                          />
                          <Knob
                            label={`OSC ${i + 1} fine`}
                            value={o.fine}
                            min={-100}
                            max={100}
                            step={1}
                            unit="ct"
                            onChange={(fine) => osc(i, { fine })}
                          />
                          <Knob
                            label={`OSC ${i + 1} unison`}
                            value={o.voices}
                            min={1}
                            max={MAX_UNISON_VOICES}
                            step={1}
                            unit="copies"
                            onChange={(voices) => osc(i, { voices })}
                          />
                          <Knob
                            label={`OSC ${i + 1} detune`}
                            value={o.detune}
                            min={-50}
                            max={50}
                            step={1}
                            unit="ct"
                            onChange={(detune) => osc(i, { detune })}
                          />
                        </div>
                      </div>
                      <div className="sy-feature-links">
                        <Help topic="pitch" onHelp={explain} />
                        <Help topic="unison" onHelp={explain} />
                        {!o.enabled && <span>Enable to hear this layer.</span>}
                      </div>
                    </div>
                  ))}
                  {advanced && (
                    <div role="tabpanel" id="sy-osc-panel-3" aria-labelledby="sy-osc-tab-3"
                      hidden={selectedOscillator !== 3}>
                      <SubOscillator value={patch.sub}
                        onChange={(values) => update((p) => ({ ...p, sub: { ...p.sub, ...values } }))} />
                    </div>
                  )}
                </Module>
                <Module
                  title={advanced ? 'Filters' : 'Filter · shape the brightness'}
                  topic="filters"
                  onHelp={explain}
                  color="var(--hw-brand-red)"
                >
                  {advanced && (
                    <label className="sy-inline-select">
                      Filter routing
                      <select
                        aria-label="Filter routing"
                        value={patch.routing}
                        onChange={(e) =>
                          update((p) => ({ ...p, routing: e.target.value as Patch['routing'] }))
                        }
                      >
                        <option value="parallel">Parallel · mix both outputs</option>
                        <option value="series">Series · Filter 1 into Filter 2</option>
                      </select>
                    </label>
                  )}
                  {advanced && (
                    <div className="sy-osc-tabs sy-filter-tabs" role="tablist" aria-label="Filters">
                      {patch.filters.map((f, i) => (
                        <button
                          key={i}
                          ref={(element) => { filterTabs.current[i] = element }}
                          type="button"
                          role="tab"
                          id={`sy-filter-tab-${i}`}
                          aria-controls={`sy-filter-panel-${i}`}
                          aria-selected={selectedFilter === i}
                          tabIndex={selectedFilter === i ? 0 : -1}
                          onClick={() => setActiveFilter(i)}
                          onKeyDown={(event) => {
                            const count = patch.filters.length
                            const next = event.key === 'ArrowRight' ? (i + 1) % count
                              : event.key === 'ArrowLeft' ? (i + count - 1) % count
                              : event.key === 'Home' ? 0
                              : event.key === 'End' ? count - 1 : null
                            if (next === null) return
                            event.preventDefault()
                            setActiveFilter(next)
                            filterTabs.current[next]?.focus()
                          }}
                        >
                          <span>Filter {i + 1}</span>
                          <span className="sy-osc-tab-status">{f.enabled ? 'On' : 'Bypassed'}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="sy-filter-panels">
                    {patch.filters.slice(0, advanced ? 2 : 1).map((f, i) => (
                      <div
                        className={`sy-filter-card${f.enabled ? '' : ' sy-filter-card--bypassed'}`}
                        key={i}
                        role={advanced ? 'tabpanel' : undefined}
                        id={`sy-filter-panel-${i}`}
                        aria-labelledby={advanced ? `sy-filter-tab-${i}` : undefined}
                        hidden={selectedFilter !== i}
                      >
                        <div className="sy-filter-header">
                          <label className="sy-enable">
                            <input
                              type="checkbox"
                              aria-label={`Filter ${i + 1} enabled`}
                              checked={f.enabled}
                              onChange={(e) => filter(i, { enabled: e.target.checked })}
                            />
                            Filter {i + 1}
                          </label>
                          {advanced ? (
                            <select
                              aria-label={`Filter ${i + 1} type`}
                              value={f.type}
                              onChange={(e) => filter(i, { type: e.target.value as Filter['type'] })}
                            >
                              <option value="lowpass">Low-pass · 12 dB</option>
                              <option value="highpass">High-pass · 12 dB</option>
                              <option value="bandpass">Band-pass</option>
                            </select>
                          ) : (
                            <span className="sy-filter-type">{f.type === 'lowpass' ? 'Low-pass · 12 dB' : f.type === 'highpass' ? 'High-pass · 12 dB' : 'Band-pass'}</span>
                          )}
                        </div>
                        <div className="sy-filter-stage">
                          <FilterResponse value={f} label={`Filter ${i + 1} response`} onCutoffChange={(cutoff) => filter(i, { cutoff })} />
                          <Knob
                            label={`Filter ${i + 1} resonance`}
                            displayLabel="Resonance"
                            appearance="vertical"
                            value={f.resonance}
                            min={0.1}
                            max={15}
                            step={0.1}
                            target={`f${i}.resonance` as Target}
                            onChange={(resonance) => filter(i, { resonance })}
                          />
                          <Knob
                            label={`Filter ${i + 1} cutoff`}
                            displayLabel="Cutoff"
                            appearance="horizontal"
                            value={f.cutoff}
                            min={20}
                            max={18000}
                            step={1}
                            unit="Hz"
                            log
                            target={`f${i}.cutoff` as Target}
                            onChange={(cutoff) => filter(i, { cutoff })}
                          />
                        </div>
                        {advanced && (
                          <div className="sy-filter-inputs" role="group" aria-label={`Filter ${i + 1} oscillator inputs`}>
                            <span>Inputs</span>
                            {patch.oscillators.map((o, n) => (
                              <button
                                key={n}
                                type="button"
                                aria-label={`Route oscillator ${n + 1} to Filter ${i + 1}`}
                                aria-pressed={o.route === `f${i + 1}`}
                                onClick={() => osc(n, { route: o.route === `f${i + 1}` ? 'bypass' : i === 0 ? 'f1' : 'f2' })}
                              >
                                OSC {n + 1}
                              </button>
                            ))}
                            <button type="button" aria-label={`Route Sub to Filter ${i + 1}`}
                              aria-pressed={!patch.sub.directOut && patch.sub.route === `f${i + 1}`}
                              onClick={() => update((p) => ({ ...p, sub: {
                                ...p.sub,
                                route: i === 0 ? 'f1' : 'f2',
                                directOut: !p.sub.directOut && p.sub.route === `f${i + 1}`,
                              } }))}>
                              SUB
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                  {advanced && (
                    <p className="sy-caption">
                      {patch.routing === 'series'
                        ? 'OSC → assigned entry → Filter 1 (if entered) → Filter 2 → volume envelope'
                        : 'OSC → assigned filter → mix → volume envelope'}
                      . Disabled filters pass sound through; bypass skips both.
                    </p>
                  )}
                </Module>
              </div>
              <div className="sy-right">
                <Module
                  title="Volume envelope"
                  subtitle="How a note starts, holds, and fades"
                  topic="envelopes"
                  onHelp={explain}
                  color="var(--hw-secondary-green)"
                >
                  <EnvelopeEditor
                    value={patch.env}
                    onChange={(env) => update((p) => ({ ...p, env }))}
                    engine={engine}
                    label="Volume"
                  />
                  <Help topic="adsr" onHelp={explain} />
                </Module>
                {advanced && (
                  <Module
                    title="ENV 2 · assignable envelope"
                    topic="envelopes"
                    onHelp={explain}
                    color="var(--hw-secondary-green)"
                  >
                    {sourceButton('env2')}
                    <EnvelopeEditor
                      value={patch.env2}
                      onChange={(env2) => update((p) => ({ ...p, env2 }))}
                      engine={engine}
                      secondary
                      label="ENV 2"
                    />
                  </Module>
                )}
                <Module
                  title="LFO · repeating movement"
                  subtitle="Make another control move automatically"
                  topic="lfo"
                  onHelp={explain}
                  color="var(--hw-secondary-orange)"
                >
                  <WaveSketch wave={patch.lfo.wave} />
                  <WavePicker
                    label="LFO waveform"
                    value={patch.lfo.wave}
                    onChange={(wave) => update((p) => ({ ...p, lfo: { ...p.lfo, wave } }))}
                  />
                  <div className={`sy-controls${advanced ? ' sy-lfo-controls--advanced' : ''}`}>
                    {advanced && sourceButton('lfo')}
                    <Knob
                      label="LFO rate"
                      value={patch.lfo.rate}
                      min={0.1}
                      max={20}
                      step={0.1}
                      unit="Hz"
                      log
                      onChange={(rate) => update((p) => ({ ...p, lfo: { ...p.lfo, rate } }))}
                    />
                    {!advanced && !customLfo && (
                      <>
                        <label className="sy-lfo-destination">
                          Move
                          <select
                            aria-label="LFO destination"
                            value={lfoRoute?.target ?? ''}
                            onChange={(e) =>
                              update((p) => ({
                                ...p,
                                routes: [
                                  ...p.routes.filter((r) => r.source !== 'lfo'),
                                  ...(e.target.value
                                    ? [
                                        {
                                          source: 'lfo' as const,
                                          target: e.target.value as Target,
                                          amount: lfoRoute?.amount ?? 0.2,
                                        },
                                      ]
                                    : []),
                                ],
                              }))
                            }
                          >
                            <option value="">No destination</option>
                            <option value="o0.pitch">Oscillator 1 pitch</option>
                            <option value="f0.cutoff">Filter 1 cutoff</option>
                            <option value="volume">Output level</option>
                            {lfoRoute && !['o0.pitch', 'f0.cutoff', 'volume'].includes(lfoRoute.target) && (
                              <option value={lfoRoute.target}>Advanced destination</option>
                            )}
                          </select>
                        </label>
                        <Knob
                          label="LFO amount"
                          value={lfoRoute?.amount ?? 0}
                          min={-1}
                          max={1}
                          multiplier={100}
                          unit="%"
                          onChange={(amount) => {
                            if (lfoRoute) update((p) => setConnection(p, 'lfo', lfoRoute.target, amount))
                            else setMessage('Choose an LFO destination first.')
                          }}
                        />
                      </>
                    )}
                  </div>
                  {!advanced && customLfo && (
                    <p className="sy-caption">
                      Custom LFO connections are active.{' '}
                      <button className="sy-help" onClick={() => setAdvanced(true)}>
                        Open advanced mode to edit them
                      </button>
                    </p>
                  )}
                  <p className="sy-caption sy-module-tip">
                    Rate is repeats per second. Small amounts work best for gentle pitch movement.
                  </p>
                </Module>
              </div>
              <div className="sy-monitor">
                {advanced && (
                  <Module
                    title="Modulation connections"
                    topic="routing"
                    onHelp={explain}
                    color="var(--hw-secondary-green)"
                  >
                    <p className="sy-caption">Active connections and their amounts.</p>
                    {patch.routes.length === 0 && <p>No active connections.</p>}
                    <ul className="sy-connections" aria-label="Active modulation connections">
                      {patch.routes.map((r) => {
                        const t = TARGETS.find((t) => t.id === r.target)!
                        return (
                          <li className="sy-connection" key={r.source + r.target}>
                            <div>
                              <strong>
                                {r.source === 'lfo' ? 'LFO' : 'ENV 2'} → {t.label}
                              </strong>
                              <p className="sy-caption">
                                100%: {t.unit}
                                {r.source === 'env2' ? ' (one direction)' : ''}
                              </p>
                            </div>
                            <span className="sy-connection-amount" aria-label="Amount">
                              {Math.round(r.amount * 100)}%
                            </span>
                          </li>
                        )
                      })}
                    </ul>
                  </Module>
                )}
                <Module
                  title="Listen & look"
                  subtitle="Actual output after filtering and volume shaping"
                  topic="keyboard"
                  onHelp={explain}
                >
                  <OutputWave engine={engine} />
                  <div className="sy-output-controls">
                    <Knob
                      label="Master volume"
                      value={patch.volume}
                      min={0}
                      max={1}
                      multiplier={100}
                      unit="%"
                      target="volume"
                      onChange={(volume) => update((p) => ({ ...p, volume }))}
                    />
                    <p className="sy-caption">
                      Play the same note while changing one control at a time. The wave above shows the sound
                      leaving the synth, after processing.
                    </p>
                  </div>
                </Module>
              </div>
            </div>
            <section className="panel sy-keyboard-panel" aria-label="Play your instrument">
              {!keyboardCollapsed && (
                <div
                  className="sy-keyboard-resize"
                  role="separator"
                  tabIndex={0}
                  aria-label="Resize keyboard"
                  aria-orientation="horizontal"
                  aria-controls="sy-keyboard-content"
                  aria-valuemin={MIN_KEYBOARD_HEIGHT}
                  aria-valuemax={maxKeyboardHeight}
                  aria-valuenow={keyboardHeight}
                  aria-valuetext={`${keyboardHeight} pixels tall`}
                  title="Drag up or down to resize the keyboard. Use arrow keys when focused."
                  onPointerDown={(e) => {
                    if (e.button !== 0 || keyboardDrag.current) return
                    e.preventDefault()
                    e.currentTarget.focus()
                    e.currentTarget.setPointerCapture(e.pointerId)
                    keyboardDrag.current = { pointerId: e.pointerId, y: e.clientY, height: keyboardHeight }
                  }}
                  onPointerMove={(e) => {
                    const drag = keyboardDrag.current
                    if (drag?.pointerId === e.pointerId) resizeKeyboard(drag.height + drag.y - e.clientY)
                  }}
                  onPointerUp={(e) => {
                    if (keyboardDrag.current?.pointerId !== e.pointerId) return
                    keyboardDrag.current = null
                    e.currentTarget.releasePointerCapture(e.pointerId)
                  }}
                  onPointerCancel={() => { keyboardDrag.current = null }}
                  onLostPointerCapture={() => { keyboardDrag.current = null }}
                  onKeyDown={(e) => {
                    if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return
                    e.preventDefault()
                    resizeKeyboard(e.key === 'Home' ? MIN_KEYBOARD_HEIGHT : e.key === 'End'
                      ? maxKeyboardHeight : keyboardHeight + (e.key === 'ArrowUp' ? 10 : -10))
                  }}
                >
                  <span aria-hidden="true" />
                </div>
              )}
              <div className="sy-keyboard-toolbar">
                <div className="sy-octave" hidden={keyboardCollapsed}>
                  <button
                    className="btn btn--outline btn--sm"
                    disabled={octave <= 1}
                    onClick={() => {
                      panic()
                      setOctave((o) => o - 1)
                    }}
                  >
                    Octave −
                  </button>
                  <span>
                    C{octave}–B{octave + 1}
                  </span>
                  <button
                    className="btn btn--outline btn--sm"
                    disabled={octave >= 6}
                    onClick={() => {
                      panic()
                      setOctave((o) => o + 1)
                    }}
                  >
                    Octave +
                  </button>
                </div>
                <div className="sy-keyboard-actions">
                  <Help topic="keyboard" onHelp={explain} />
                  <button
                    type="button"
                    className="btn btn--outline btn--sm"
                    aria-expanded={!keyboardCollapsed}
                    aria-controls="sy-keyboard-content"
                    onClick={() => {
                      panic()
                      setKeyboardCollapsed((collapsed) => !collapsed)
                    }}
                  >
                    {keyboardCollapsed ? 'Expand keyboard' : 'Collapse keyboard'}
                  </button>
                </div>
              </div>
              <div id="sy-keyboard-content" hidden={keyboardCollapsed}>
                <div className="sy-keyboard-scroll">
                  <div className="sy-keyboard" style={{ height: keyboardHeight }} role="group" aria-label="Two-octave piano keyboard">
                    {Array.from({ length: 24 }, (_, n) => {
                      const midi = (octave + 1) * 12 + n,
                        black = !whiteNotes.includes(n),
                        whitesBefore = whiteNotes.filter((w) => w < n).length
                      const shortcut = Object.entries(SHORTCUTS)
                        .find(([, note]) => note === n)?.[0]
                        .replace('Key', '')
                        .replace('Semicolon', ';')
                        .replace('Quote', "'")
                      const left = black
                        ? ((whitesBefore - 0.31) / 14) * 100
                        : (whiteNotes.indexOf(n) / 14) * 100
                      const name = `${NOTE_NAMES[n % 12]}${octave + Math.floor(n / 12)}`
                      return (
                        <button
                          key={midi}
                          type="button"
                          className={`sy-key ${black ? 'sy-key--black' : 'sy-key--white'}${pressed.includes(midi) ? ' sy-key--pressed' : ''}`}
                          style={{ left: `${left}%`, width: `${((black ? 0.62 : 1) / 14) * 100}%` }}
                          aria-label={`Play ${name}${shortcut ? `, shortcut ${shortcut}` : ''}`}
                          aria-pressed={pressed.includes(midi)}
                          onPointerDown={(e) => {
                            e.preventDefault()
                            e.currentTarget.focus()
                            e.currentTarget.setPointerCapture(e.pointerId)
                            void play(`pointer:${e.pointerId}`, midi)
                          }}
                          onPointerUp={(e) => release(`pointer:${e.pointerId}`)}
                          onPointerCancel={(e) => release(`pointer:${e.pointerId}`)}
                          onLostPointerCapture={(e) => release(`pointer:${e.pointerId}`)}
                          onKeyDown={(e) => {
                            if ([' ', 'Enter'].includes(e.key)) {
                              e.preventDefault()
                              if (!e.repeat) void play(`button:${midi}`, midi)
                            }
                          }}
                          onKeyUp={(e) => {
                            if ([' ', 'Enter'].includes(e.key)) {
                              e.preventDefault()
                              release(`button:${midi}`)
                            }
                          }}
                          onBlur={() => release(`button:${midi}`)}
                        >
                          <span>
                            {shortcut && <kbd>{shortcut}</kbd>}
                            <span>{name}</span>
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>
                <p className="sy-caption">
                  Computer keys: A W S E D F T G Y H U J K I L O ; &apos; P. Shortcuts pause while typing in controls. Up to
                  eight notes, including release tails.
                </p>
              </div>
            </section>
          </div>
        </RoutingContext.Provider>
        <details className="sy-bottom-help">
          <summary>Explore the concepts</summary>
          <div className="sy-feature-links">
            {Object.entries(LESSONS).map(([id, l]) => (
              <button key={id} className="sy-help" onClick={() => explain(id)}>
                {l.title.split(':')[0]}
              </button>
            ))}
          </div>
        </details>
      </div>
    </main>
  )
}
