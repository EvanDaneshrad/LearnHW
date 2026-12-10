export type Song = {
  id: string
  name: string
  bpm: number
  notes: { midi: number; beat: number; duration: number }[]
}

// Each playback owns its note IDs so stopping a song leaves live playing alone.
export class SongPlayer {
  private timers: ReturnType<typeof setTimeout>[] = []
  private active = new Set<string>()
  private run = 0
  private noteOn: (id: string, midi: number) => void
  private noteOff: (id: string) => void

  constructor(
    noteOn: (id: string, midi: number) => void,
    noteOff: (id: string) => void,
  ) {
    this.noteOn = noteOn
    this.noteOff = noteOff
  }

  start(song: Song, onEnd: () => void) {
    this.stop()
    const run = this.run
    const beatMs = 60000 / song.bpm
    let end = 0
    song.notes.forEach((note, i) => {
      const id = `song:${run}:${i}`
      this.timers.push(setTimeout(() => {
        this.active.add(id)
        this.noteOn(id, note.midi)
      }, note.beat * beatMs))
      const releaseAt = (note.beat + note.duration) * beatMs
      end = Math.max(end, releaseAt)
      this.timers.push(setTimeout(() => {
        this.active.delete(id)
        this.noteOff(id)
      }, releaseAt))
    })
    this.timers.push(setTimeout(() => {
      this.timers = []
      onEnd()
    }, end))
  }

  stop() {
    this.run++
    this.timers.forEach(clearTimeout)
    this.timers = []
    this.active.forEach((id) => this.noteOff(id))
    this.active.clear()
  }
}
