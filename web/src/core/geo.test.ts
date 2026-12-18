import { describe, expect, it } from 'vitest'
import {
  decodeGeohashBounds,
  destination,
  distanceM,
  encodeGeohash,
  geohashWithNeighbours,
  headingDiffDeg,
} from './geo'

describe('geo', () => {
  it('distance and destination agree', () => {
    const a = { lat: 11.35, lon: 76.79 }
    expect(distanceM(a, destination(a, 45, 1234))).toBeCloseTo(1234, 0)
  })

  it('heading difference wraps round north', () => {
    expect(headingDiffDeg(350, 10)).toBe(20)
    expect(headingDiffDeg(0, 180)).toBe(180)
  })

  it('encodes a known geohash', () => {
    // Reference value from the original geohash specification examples.
    expect(encodeGeohash({ lat: 57.64911, lon: 10.40744 }, 11)).toBe('u4pruydqqvj')
  })

  it('round-trips a point into its own cell', () => {
    const p = { lat: 28.35, lon: 77.54 }
    const b = decodeGeohashBounds(encodeGeohash(p, 5))
    expect(p.lat).toBeGreaterThanOrEqual(b.latMin)
    expect(p.lat).toBeLessThanOrEqual(b.latMax)
    expect(p.lon).toBeGreaterThanOrEqual(b.lonMin)
    expect(p.lon).toBeLessThanOrEqual(b.lonMax)
  })

  it('returns the cell and its 8 neighbours, which cover a hazard across a border', () => {
    const p = { lat: 28.35, lon: 77.54 }
    const cells = geohashWithNeighbours(p, 5)
    expect(cells).toHaveLength(9)
    expect(cells).toContain(encodeGeohash(destination(p, 90, 4_000), 5))
  })
})
