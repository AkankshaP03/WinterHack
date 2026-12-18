import { hazardCell, PhoneAgent, type Alert } from '../core/agent'
import { TRAIL_LENGTH_M, TRAIL_POINT_SPACING_M } from '../core/constants'
import type { Hazard, LatLon } from '../core/types'
import { pointAt } from './path'
import { vehicleStateAt, type Scenario, type Vehicle } from './scenarios'

/**
 * The road a vehicle drove before the replay began, newest point first, so
 * every replayed phone starts with a full breadcrumb trail.
 */
export function seedTrail(v: Vehicle): LatLon[] {
  const trail: LatLon[] = []
  for (let back = 0; back <= TRAIL_LENGTH_M; back += TRAIL_POINT_SPACING_M) {
    const s = v.startM - back
    if (s < 0) break
    trail.push(pointAt(v.path, s).position)
  }
  return trail
}

export interface SimulationResult {
  reports: Hazard[]
  alertsByVehicle: Record<string, Alert[]>
}

/**
 * Runs a whole scenario in memory at 1 Hz, with every phone hearing every
 * hazard in its geohash cells, as the backend would deliver them. This is the
 * end-to-end check behind the two-tab demo (design doc 15.2).
 */
export function simulate(scenario: Scenario, stepS = 1): SimulationResult {
  const agents = new Map(scenario.vehicles.map((v) => [v.id, new PhoneAgent(v.id, seedTrail(v))]))
  const reports: Hazard[] = []
  const alertsByVehicle: Record<string, Alert[]> = Object.fromEntries(
    scenario.vehicles.map((v) => [v.id, []]),
  )

  for (let t = 0; t <= scenario.durationS; t += stepS) {
    for (const v of scenario.vehicles) {
      const agent = agents.get(v.id)!
      const s = vehicleStateAt(v, t)
      const { report, alerts } = agent.onFix(
        {
          tMs: t * 1000,
          position: s.position,
          headingDeg: s.headingDeg,
          speedKmh: s.speedKmh,
          decelG: s.decelG,
        },
        scenario.fogBand,
      )
      alertsByVehicle[v.id]!.push(...alerts)
      if (report) {
        reports.push(report)
        const cell = hazardCell(report)
        for (const [otherId, other] of agents) {
          if (other.listeningCells().includes(cell)) {
            alertsByVehicle[otherId]!.push(...other.receive(report, t * 1000))
          }
        }
      }
    }
  }
  return { reports, alertsByVehicle }
}
