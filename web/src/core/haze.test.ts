import { describe, expect, it } from 'vitest'
import { HAZE_CLEARER_HOLD_MS } from './constants'
import {
  bandFromScore,
  createBandTracker,
  foggierBand,
  hazeReading,
  isLensBlocked,
  type Frame,
  type HazeReading,
} from './haze'

const W = 64
const H = 48

/** A textured scene: a checker of dark and coloured patches, then a fog veil of the given strength. */
function scene(fog: number, airlight = 200): Frame {
  const data = new Uint8ClampedArray(W * H * 4)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dark = (Math.floor(x / 4) + Math.floor(y / 4)) % 2 === 0
      const rgb = dark ? [10, 12, 8] : [90, 140, 60]
      const i = (y * W + x) * 4
      for (let c = 0; c < 3; c++) data[i + c] = rgb[c]! * (1 - fog) + airlight * fog
      data[i + 3] = 255
    }
  }
  return { width: W, height: H, data }
}

function flat(value: number): Frame {
  const data = new Uint8ClampedArray(W * H * 4).fill(value)
  return { width: W, height: H, data }
}

describe('hazeReading', () => {
  it('scores a clear scene low and rises with fog', () => {
    const scores = [0, 0.3, 0.6, 0.9].map((f) => hazeReading(scene(f)).score)
    expect(scores[0]).toBeLessThan(0.1)
    for (let i = 1; i < scores.length; i++) expect(scores[i]).toBeGreaterThan(scores[i - 1]!)
  })

  it('ignores the sky: a bright top of frame does not raise the score', () => {
    const f = scene(0)
    for (let i = 0; i < W * Math.floor(H * 0.3) * 4; i++) f.data[i] = 250
    expect(hazeReading(f).score).toBeCloseTo(hazeReading(scene(0)).score, 5)
  })
})

describe('isLensBlocked', () => {
  it('flags a flat dark frame (covered lens)', () => {
    expect(isLensBlocked(hazeReading(flat(5)))).toBe(true)
  })

  it('treats a flat bright frame as dense fog, not a blocked lens', () => {
    const r = hazeReading(flat(200))
    expect(isLensBlocked(r)).toBe(false)
    expect(bandFromScore(r.score)).toBe('under25')
  })

  it('does not flag a normal scene', () => {
    expect(isLensBlocked(hazeReading(scene(0)))).toBe(false)
  })
})

describe('band helpers', () => {
  it('bands get foggier as the score rises', () => {
    expect(bandFromScore(0)).toBe('over200')
    expect(bandFromScore(1)).toBe('under25')
  })

  it('foggierBand picks the cautious one', () => {
    expect(foggierBand('100-200', '25-50')).toBe('25-50')
    expect(foggierBand('under25', 'over200')).toBe('under25')
  })
})

describe('createBandTracker', () => {
  const reading = (score: number): HazeReading => ({ score, stddev: 40, mean: 80 })
  const blocked: HazeReading = { score: 0.02, stddev: 1, mean: 3 }

  it('moves to a foggier band at once', () => {
    const push = createBandTracker()
    expect(push(0, reading(0)).band).toBe('over200')
    // Smoothing needs a few frames to cross, but never waits for the hold.
    let band = 'over200'
    for (let t = 500; t <= 3000; t += 500) band = push(t, reading(1)).band
    expect(band).toBe('under25')
  })

  it('waits before moving to a clearer band', () => {
    const push = createBandTracker()
    push(0, reading(1))
    let t = 0
    for (; t <= 4000; t += 500) push(t, reading(0))
    expect(push(t, reading(0)).band).toBe('under25')
    for (; t <= 4000 + HAZE_CLEARER_HOLD_MS + 4000; t += 500) push(t, reading(0))
    expect(push(t, reading(0)).band).toBe('over200')
  })

  it('a single odd frame does not flip the band', () => {
    const push = createBandTracker()
    push(0, reading(0))
    expect(push(500, reading(0.6)).band).toBe('over200')
  })

  it('a blocked lens keeps the last band and never clears it', () => {
    const push = createBandTracker()
    push(0, reading(0.55))
    const before = push(500, reading(0.55)).band
    const during = push(1000, blocked)
    expect(during).toMatchObject({ band: before, blocked: true })
    expect(push(1500, reading(0)).band).toBe(before)
  })

  it('assumes the worst if the lens is blocked from the start', () => {
    expect(createBandTracker()(0, blocked).band).toBe('under25')
  })
})
