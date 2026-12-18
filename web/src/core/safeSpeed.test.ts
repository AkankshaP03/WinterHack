import { describe, expect, it } from 'vitest'
import { MU_DAMP, MU_WET } from './constants'
import { maxSpeedForVisibilityKmh, safeSpeedKmh, stoppingDistanceM } from './safeSpeed'

describe('stopping distance', () => {
  it('matches the demo hook: about 53 m at 60 km/h on a damp road', () => {
    expect(stoppingDistanceM(60, MU_DAMP)).toBeCloseTo(53.3, 0)
  })

  it('a speed rounded from the formula always stops within the visibility', () => {
    for (const visibilityM of [20, 25, 50, 100, 150]) {
      for (const mu of [MU_DAMP, MU_WET]) {
        const v = maxSpeedForVisibilityKmh(visibilityM, mu)
        expect(stoppingDistanceM(v, mu)).toBeLessThanOrEqual(visibilityM)
      }
    }
  })
})

describe('safe speed table (design doc 6.3)', () => {
  const posted = 120
  it.each([
    ['under25', 30, 25],
    ['25-50', 35, 30],
    ['50-100', 55, 50],
    ['100-200', 85, 80],
  ] as const)('%s: damp %i km/h, wet %i km/h', (band, damp, wet) => {
    expect(safeSpeedKmh(band, false, posted)).toBe(damp)
    expect(safeSpeedKmh(band, true, posted)).toBe(wet)
  })

  it('uses the posted limit when there is no fog limit', () => {
    expect(safeSpeedKmh('over200', false, 100)).toBe(100)
  })

  it('lets a lower posted limit win, as on ghat roads', () => {
    expect(safeSpeedKmh('50-100', true, 40)).toBe(40)
  })
})
