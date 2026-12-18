import { describe, expect, it } from 'vitest'
import { TRAIL_MAX_POINTS, TRAIL_POINT_SPACING_M } from './constants'
import { destination, distanceM } from './geo'
import { appendToTrail, isFollowingOnTrail } from './trail'
import type { LatLon } from './types'

const START: LatLon = { lat: 28.35, lon: 77.54 }

/** A straight trail heading north, newest (the hazard) first. */
function straightTrail(lengthM: number, headingDeg = 0): LatLon[] {
  const hazard = destination(START, headingDeg, lengthM)
  const pts: LatLon[] = []
  for (let back = 0; back <= lengthM; back += TRAIL_POINT_SPACING_M)
    pts.push(destination(hazard, headingDeg + 180, back))
  return pts
}

describe('appendToTrail', () => {
  it('skips fixes closer than the point spacing', () => {
    const t1 = appendToTrail([], START)
    const t2 = appendToTrail(t1, destination(START, 0, 10))
    expect(t2).toHaveLength(1)
  })

  it('keeps newest first and caps length and point count', () => {
    let trail: LatLon[] = []
    for (let i = 0; i < 100; i++)
      trail = appendToTrail(trail, destination(START, 0, i * TRAIL_POINT_SPACING_M))
    expect(trail.length).toBeLessThanOrEqual(TRAIL_MAX_POINTS)
    expect(distanceM(trail[0]!, destination(START, 0, 99 * TRAIL_POINT_SPACING_M))).toBeLessThan(1)
  })
})

describe('isFollowingOnTrail', () => {
  const trail = straightTrail(1_500)
  const hazard = trail[0]!

  it('warns a car 400 m behind on the same road', () => {
    const me = destination(hazard, 180, 400)
    const r = isFollowingOnTrail(trail, me, 0)
    expect(r.following).toBe(true)
    expect(r.alongToHazardM).toBeCloseTo(400, -1)
  })

  it('allows GPS error up to the 30 m tolerance', () => {
    const me = destination(destination(hazard, 180, 400), 90, 25)
    expect(isFollowingOnTrail(trail, me, 0).following).toBe(true)
  })

  it('ignores the opposite carriageway, even inside the tolerance', () => {
    const me = destination(destination(hazard, 180, 400), 90, 20)
    expect(isFollowingOnTrail(trail, me, 180).following).toBe(false)
  })

  it('ignores a parallel road further away than the tolerance', () => {
    const me = destination(destination(hazard, 180, 400), 90, 80)
    expect(isFollowingOnTrail(trail, me, 0).following).toBe(false)
  })

  it('ignores cars beyond the alert radius', () => {
    const longTrail = straightTrail(3_000).slice(0, 30)
    const me = destination(hazard, 180, 1_800)
    expect(isFollowingOnTrail(longTrail, me, 0).following).toBe(false)
  })

  it('ignores cars already past the hazard', () => {
    const me = destination(hazard, 0, 200)
    expect(isFollowingOnTrail(trail, me, 0).following).toBe(false)
  })

  describe('hairpin bend', () => {
    // Road comes north, turns 180 degrees through a tight bend, and the hazard
    // vehicle brakes 150 m after the bend heading south. Newest first.
    const north = straightTrail(400, 0).reverse() // oldest first while building
    const bendStart = north[north.length - 1]!
    const bend: LatLon[] = []
    for (let a = 30; a <= 180; a += 30) {
      // A 20 m radius turn to the right, centred 20 m east of the bend start.
      const centre = destination(bendStart, 90, 20)
      bend.push(destination(centre, 270 + a, 20))
    }
    const afterBend = bend[bend.length - 1]!
    const south = [50, 100, 150].map((d) => destination(afterBend, 180, d))
    const trailOldestFirst = [...north, ...bend, ...south]
    const hairpinTrail = [...trailOldestFirst].reverse()

    it('warns the car behind even though it faces the opposite compass direction', () => {
      // 200 m before the bend, heading north, while the hazard vehicle faces south.
      const me = destination(bendStart, 180, 200)
      const r = isFollowingOnTrail(hairpinTrail, me, 0)
      expect(r.following).toBe(true)
      expect(r.alongToHazardM).toBeGreaterThan(300)
    })

    it('ignores a car on the other loop driving down, inside the tolerance', () => {
      // The southbound loop is 40 m east of the northbound one; a car driving
      // down the northbound line's twin would face south on a north segment.
      const me = destination(bendStart, 180, 200)
      expect(isFollowingOnTrail(hairpinTrail, me, 180).following).toBe(false)
    })
  })
})
