import { describe, expect, it } from 'vitest'
import { destination } from './geo'
import { decideAlert, findMergeTarget, parseHazard, roundDistanceForSpeechM } from './hazard'
import type { Hazard } from './types'

const base: Hazard = {
  id: 'h1',
  reporterId: 'phone-a',
  lat: 28.35,
  lon: 77.54,
  headingDeg: 0,
  speedBeforeKmh: 80,
  speedAfterKmh: 20,
  fogBand: '25-50',
  trail: [
    { lat: 28.35, lon: 77.54 },
    destination({ lat: 28.35, lon: 77.54 }, 180, 500),
    destination({ lat: 28.35, lon: 77.54 }, 180, 1000),
  ],
  createdAtMs: 1_000_000,
  reports: 1,
}

describe('parseHazard', () => {
  it('accepts a well-formed hazard', () => {
    expect(parseHazard(base)).not.toBeNull()
  })

  it.each([
    ['a missing id', { ...base, id: '' }],
    ['an impossible speed', { ...base, speedBeforeKmh: 900 }],
    ['an unknown fog band', { ...base, fogBand: 'soup' }],
    ['a trail too long', { ...base, trail: Array(31).fill(base.trail[0]) }],
    ['a bad coordinate', { ...base, lat: 123 }],
    ['not an object', 'hello'],
  ])('rejects %s', (_, value) => {
    expect(parseHazard(value)).toBeNull()
  })
})

describe('decideAlert', () => {
  const me = {
    reporterId: 'phone-b',
    position: destination(base, 180, 400),
    headingDeg: 0,
    nowMs: base.createdAtMs + 1000,
  }

  it('alerts a phone behind on the trail', () => {
    expect(decideAlert(base, me)).toMatchObject({ alert: true })
  })

  it('never alerts the phone that reported it', () => {
    expect(decideAlert(base, { ...me, reporterId: 'phone-a' })).toEqual({
      alert: false,
      reason: 'own-report',
    })
  })

  it('ignores expired hazards', () => {
    expect(decideAlert(base, { ...me, nowMs: base.createdAtMs + 11 * 60_000 })).toEqual({
      alert: false,
      reason: 'expired',
    })
  })
})

describe('findMergeTarget', () => {
  it('matches a retry of the same report', () => {
    expect(findMergeTarget([base], { ...base })).toBe(base)
  })

  it('merges a second car braking at the same spot', () => {
    const other = {
      ...base,
      id: 'h2',
      reporterId: 'phone-c',
      ...destination(base, 180, 50),
      createdAtMs: base.createdAtMs + 20_000,
    }
    expect(findMergeTarget([base], other)).toBe(base)
  })

  it('keeps the opposite direction separate', () => {
    expect(findMergeTarget([base], { ...base, id: 'h2', headingDeg: 180 })).toBeNull()
  })

  it('keeps reports far apart or minutes apart separate', () => {
    const far = { ...base, id: 'h2', ...destination(base, 0, 500) }
    const late = { ...base, id: 'h3', createdAtMs: base.createdAtMs + 5 * 60_000 }
    expect(findMergeTarget([base], far)).toBeNull()
    expect(findMergeTarget([base], late)).toBeNull()
  })
})

describe('roundDistanceForSpeechM', () => {
  it('rounds to 50 m over 100 m and 10 m below', () => {
    expect(roundDistanceForSpeechM(387)).toBe(400)
    expect(roundDistanceForSpeechM(64)).toBe(60)
  })
})
