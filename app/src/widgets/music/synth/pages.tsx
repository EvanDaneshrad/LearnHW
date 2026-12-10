import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { LESSONS } from './lessons'
import { WaveSketch } from './controls'
import './synth.css'

export function MusicHome() {
  return (
    <main className="page sy-page">
      <div className="container widgets-page">
        <section className="panel sy-hero">
          <div>
            <div className="eyebrow">Music</div>
            <h1 className="h1">Build your own sound</h1>
            <p>No production experience needed. Discover how a synth turns simple waves into instruments.</p>
          </div>
          <Link className="btn" to="/music/synth-explorer">
            Open Synth Explorer
          </Link>
        </section>
        <h2 className="h5 eyebrow">Learn by listening</h2>
        <div className="widgets-grid">
          {Object.entries(LESSONS).map(([id, lesson]) => (
            <Link className="widget-card" to={`/music/learn/${id}`} key={id}>
              <div className="title-row">
                <h3>{lesson.title}</h3>
              </div>
              <p>{lesson.short}</p>
              <span className="button">Open lesson</span>
            </Link>
          ))}
        </div>
      </div>
    </main>
  )
}
function Diagram({ topic }: { topic: string }) {
  if (['oscillators', 'waveforms', 'pitch', 'unison'].includes(topic))
    return (
      <figure className="sy-lesson-diagram">
        <div className="sy-lesson-waves">
          {(['sine', 'triangle', 'sawtooth', 'square'] as const).map((w) => (
            <div key={w}>
              <WaveSketch wave={w} />
              <strong>{w}</strong>
            </div>
          ))}
        </div>
        <figcaption>Different repeating shapes give the same note different characters.</figcaption>
      </figure>
    )
  if (['envelopes', 'adsr'].includes(topic))
    return (
      <figure className="sy-lesson-diagram">
        <svg
          viewBox="0 0 680 180"
          role="img"
          aria-label="ADSR rises during attack, falls during decay, holds at sustain, and fades after key release"
        >
          <path className="sy-grid-line" d="M35 130H650M35 20V130" />
          <path className="sy-env-line" d="M35 130L145 25L275 70L480 70L620 130" />
          <text x="65" y="155">
            Attack · time
          </text>
          <text x="195" y="155">
            Decay · time
          </text>
          <text x="335" y="155">
            Sustain · level
          </text>
          <text x="520" y="155">
            Release · time
          </text>
          <text x="400" y="45">
            Let go of key
          </text>
          <path className="sy-grid-line" d="M480 50V135" />
        </svg>
        <figcaption>The length of the sustain stage depends on how long you hold the key.</figcaption>
      </figure>
    )
  if (topic === 'filters')
    return (
      <figure className="sy-lesson-diagram">
        <svg
          viewBox="0 0 680 170"
          role="img"
          aria-label="Low-pass filter passes low frequencies and reduces high frequencies beyond the cutoff"
        >
          <path className="sy-grid-line" d="M35 125H650M35 15V125M310 15V130" />
          <path className="sy-env-line" d="M35 38H265Q305 5 335 60T600 122" />
          <text x="55" y="153">
            Low frequencies
          </text>
          <text x="270" y="153">
            Cutoff
          </text>
          <text x="480" y="153">
            High frequencies
          </text>
        </svg>
        <figcaption>Illustrative low-pass response. Resonance emphasizes the area near cutoff.</figcaption>
      </figure>
    )
  return (
    <figure className="sy-lesson-diagram">
      <div className="sy-signal-flow">
        <span>{topic === 'lfo' || topic === 'routing' ? 'LFO / ENV 2' : 'Keyboard note'}</span>
        <span aria-hidden="true">→</span>
        <span>{topic === 'lfo' || topic === 'routing' ? 'Connection amount' : 'Oscillators & filters'}</span>
        <span aria-hidden="true">→</span>
        <span>
          {topic === 'lfo' || topic === 'routing' ? 'Destination control' : 'Volume envelope & output'}
        </span>
      </div>
      <figcaption>
        {topic === 'lfo' || topic === 'routing'
          ? 'A source moves a destination by an adjustable amount.'
          : 'Your settings turn each played note into a shaped sound.'}
      </figcaption>
    </figure>
  )
}
export function LessonPage() {
  const { topic } = useParams(),
    lesson = topic ? LESSONS[topic] : undefined
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [topic])
  if (!lesson)
    return (
      <main className="page">
        <div className="container">
          <h1 className="h1">Lesson not found</h1>
          <Link to="/music">Browse music lessons</Link>
        </div>
      </main>
    )
  const entries = Object.keys(LESSONS),
    index = entries.indexOf(topic!)
  return (
    <main className="page sy-page">
      <article className="container sy-lesson">
        <div className="sy-lesson-nav">
          <Link to="/music">All music lessons</Link>
          <Link className="btn" to="/music/synth-explorer">
            Return to synth
          </Link>
        </div>
        <header>
          <div className="eyebrow">Music · Synth fundamentals</div>
          <h1 className="h1">{lesson.title}</h1>
          <p className="lead">{lesson.short}</p>
        </header>
        <Diagram topic={topic!} />
        <section>
          <h2>How it works</h2>
          {lesson.paragraphs.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </section>
        <section className="panel sy-lesson-experiment">
          <h2>Listen for</h2>
          <p>{lesson.listen}</p>
          <h2>Try it yourself</h2>
          <p>{lesson.experiment}</p>
          <Link className="btn" to="/music/synth-explorer">
            Try this in the synth
          </Link>
        </section>
        <section>
          <h2>A sound to build</h2>
          <p>{lesson.recipe}</p>
          <h2>A common mix-up</h2>
          <p>{lesson.mistake}</p>
        </section>
        <nav className="sy-lesson-nav" aria-label="Related lessons">
          {index > 0 && (
            <Link to={`/music/learn/${entries[index - 1]}`}>
              Previous: {LESSONS[entries[index - 1]].title.split(':')[0]}
            </Link>
          )}
          {index < entries.length - 1 && (
            <Link to={`/music/learn/${entries[index + 1]}`}>
              Next: {LESSONS[entries[index + 1]].title.split(':')[0]}
            </Link>
          )}
        </nav>
      </article>
    </main>
  )
}
