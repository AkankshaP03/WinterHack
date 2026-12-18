import { describe, expect, it } from 'vitest'
import { createBrakeDetector, type MotionSample } from './brake'

const run = (samples: MotionSample[]) => {
  const push = createBrakeDetector()
  return samples.map(push).filter((e) => e !== null)
}

describe('hard-brake detection', () => {
  it('fires on a 30 km/h drop within 2 s from highway speed', () => {
    const events = run([
      { tMs: 0, speedKmh: 80 },
      { tMs: 1000, speedKmh: 80 },
      { tMs: 2000, speedKmh: 65 },
    ])
    expect(events).toHaveLength(1)
    expect(events[0]).toMatchObject({ speedBeforeKmh: 80, speedAfterKmh: 65, reason: 'speed-drop' })
  })

  it('ignores a gentle slow-down', () => {
    const events = run([0, 1, 2, 3, 4, 5].map((s) => ({ tMs: s * 1000, speedKmh: 80 - s * 4 })))
    expect(events).toHaveLength(0)
  })

  it('ignores stops that start below 30 km/h, like city traffic', () => {
    expect(
      run([
        { tMs: 0, speedKmh: 28 },
        { tMs: 1000, speedKmh: 5 },
      ]),
    ).toHaveLength(0)
  })

  it('fires on sustained deceleration even before the GPS speed catches up', () => {
    const events = run([
      { tMs: 0, speedKmh: 60, decelG: 0.5 },
      { tMs: 300, speedKmh: 58, decelG: 0.5 },
      { tMs: 600, speedKmh: 55, decelG: 0.5 },
    ])
    expect(events).toHaveLength(1)
    expect(events[0]?.reason).toBe('deceleration')
  })

  it('ignores a short jolt such as a pothole or speed breaker', () => {
    expect(
      run([
        { tMs: 0, speedKmh: 60, decelG: 0.9 },
        { tMs: 200, speedKmh: 60, decelG: 0.1 },
        { tMs: 400, speedKmh: 60, decelG: 0.9 },
        { tMs: 600, speedKmh: 60, decelG: 0 },
      ]),
    ).toHaveLength(0)
  })

  it('reports one hazard per stop, not one per sample', () => {
    const events = run([
      { tMs: 0, speedKmh: 80 },
      { tMs: 1000, speedKmh: 60 },
      { tMs: 2000, speedKmh: 40 },
      { tMs: 3000, speedKmh: 20 },
    ])
    expect(events).toHaveLength(1)
  })
})
