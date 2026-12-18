import { describe, expect, it } from 'vitest'
import { BRAKE_TO_ALERT_TARGET_MS } from '../core/constants'
import { EXPRESSWAY, GHAT } from './scenarios'
import { simulate } from './simulate'

/**
 * The end-to-end replay check (design doc 15.2): the car behind gets exactly
 * one alert, the opposite direction gets none, and the braking car does not
 * warn itself.
 */
describe.each([EXPRESSWAY, GHAT])('replay: $title', (scenario) => {
  const result = simulate(scenario)

  it('the braking vehicle reports exactly one hazard', () => {
    expect(result.reports.filter((r) => r.reporterId === 'A')).toHaveLength(1)
  })

  for (const v of scenario.vehicles) {
    it(`${v.label}: ${v.expectAlert ? 'warned exactly once' : 'not warned by car A'}`, () => {
      const fromA = result.alertsByVehicle[v.id]!.filter((a) => a.hazard.reporterId === 'A')
      expect(fromA).toHaveLength(v.expectAlert ? 1 : 0)
    })
  }

  it('the following vehicle is warned within the latency target in replay time', () => {
    const alert = result.alertsByVehicle.B!.find((a) => a.hazard.reporterId === 'A')!
    expect(alert.brakeToAlertMs).toBeLessThanOrEqual(BRAKE_TO_ALERT_TARGET_MS)
    expect(alert.distanceM).toBeGreaterThan(200)
    expect(alert.distanceM).toBeLessThan(600)
  })
})
