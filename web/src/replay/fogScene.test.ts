import { describe, expect, it } from 'vitest'
import { bandFromScore, createBandTracker, hazeReading } from '../core/haze'
import { FOG_BANDS } from '../core/types'
import { FOG_PROFILE_DURATION_S, renderFogScene, simulatedVisibilityM } from './fogScene'

/** The true band for a visibility, by the band definitions. */
const trueBand = (v: number) =>
  v < 25 ? 'under25' : v < 50 ? '25-50' : v < 100 ? '50-100' : v < 200 ? '100-200' : 'over200'

describe('haze score on the fog simulator', () => {
  it('the score rises steadily as visibility falls', () => {
    const scores = [1000, 300, 150, 70, 35, 20].map((v) => hazeReading(renderFogScene(v)).score)
    for (let i = 1; i < scores.length; i++) expect(scores[i]).toBeGreaterThan(scores[i - 1]!)
  })

  it.each([15, 20, 30, 40, 60, 85, 120, 180, 250, 600])(
    'puts %i m visibility in the right band',
    (v) => {
      expect(bandFromScore(hazeReading(renderFogScene(v)).score)).toBe(trueBand(v))
    },
  )

  it('never reports clearer than the truth just above a band edge', () => {
    for (const v of [25, 50, 100, 200]) {
      const est = FOG_BANDS.indexOf(bandFromScore(hazeReading(renderFogScene(v * 1.02)).score))
      expect(est).toBeLessThanOrEqual(FOG_BANDS.indexOf(trueBand(v * 1.02)))
    }
  })
})

describe('the demo fog profile', () => {
  it('goes from clear to dense fog and back', () => {
    expect(simulatedVisibilityM(0)).toBeCloseTo(400)
    expect(simulatedVisibilityM(48)).toBeLessThan(25)
    expect(simulatedVisibilityM(FOG_PROFILE_DURATION_S - 1)).toBeCloseTo(400)
  })

  it('the tracker follows it into dense fog and back out', () => {
    const push = createBandTracker()
    const seen: string[] = []
    for (let t = 0; t < FOG_PROFILE_DURATION_S; t += 0.5) {
      const { band } = push(t * 1000, hazeReading(renderFogScene(simulatedVisibilityM(t), t, 160)))
      if (seen[seen.length - 1] !== band) seen.push(band)
      // Cautious: allow at most one band clearer than the truth (the smoothing lag
      // as fog thickens), never more.
      const truth = FOG_BANDS.indexOf(trueBand(simulatedVisibilityM(t)))
      expect(FOG_BANDS.indexOf(band)).toBeLessThanOrEqual(truth + 1)
    }
    // Thickening fog is followed band by band, down to dense fog.
    expect(seen.slice(0, 5)).toEqual(['over200', '100-200', '50-100', '25-50', 'under25'])
    // Lifting fog may skip bands (it clears faster than the hold), but ends clear.
    expect(seen[seen.length - 1]).toBe('over200')
  })
})
