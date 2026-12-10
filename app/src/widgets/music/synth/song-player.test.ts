import { afterEach, describe, expect, it, vi } from 'vitest'
import { SongPlayer, type Song } from './song-player'

const song: Song = {
  id: 'test', name: 'Test', bpm: 120,
  notes: [
    { midi: 60, beat: 0, duration: 1 },
    { midi: 64, beat: 0, duration: 1 },
    { midi: 67, beat: 2, duration: 1 },
  ],
}

afterEach(() => vi.useRealTimers())

describe('song playback', () => {
  it('plays chords together, releases notes on the beat, and finishes once', () => {
    vi.useFakeTimers()
    const on = vi.fn(), off = vi.fn(), end = vi.fn()
    const player = new SongPlayer(on, off)
    player.start(song, end)
    vi.advanceTimersByTime(0)
    expect(on.mock.calls.map((call) => call[1])).toEqual([60, 64])
    vi.advanceTimersByTime(500)
    expect(off).toHaveBeenCalledTimes(2)
    vi.advanceTimersByTime(500)
    expect(on.mock.calls.at(-1)?.[1]).toBe(67)
    expect(end).not.toHaveBeenCalled()
    vi.advanceTimersByTime(500)
    expect(off).toHaveBeenCalledTimes(3)
    expect(end).toHaveBeenCalledTimes(1)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('releases sounding notes and cancels future notes on stop or replacement', () => {
    vi.useFakeTimers()
    const on = vi.fn(), off = vi.fn(), end = vi.fn()
    const player = new SongPlayer(on, off)
    player.start(song, end)
    vi.advanceTimersByTime(0)
    const firstIds = on.mock.calls.map((call) => call[0])
    player.start(song, end)
    expect(off.mock.calls.map((call) => call[0])).toEqual(firstIds)
    vi.advanceTimersByTime(0)
    expect(on.mock.calls[2][0]).not.toBe(firstIds[0])
    player.stop()
    vi.runAllTimers()
    expect(on).toHaveBeenCalledTimes(4)
    expect(off).toHaveBeenCalledTimes(4)
    expect(end).not.toHaveBeenCalled()
  })
})
