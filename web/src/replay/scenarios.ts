import { GRAVITY_MS2 } from '../core/constants'
import type { FogBand, LatLon } from '../core/types'
import { buildPath, offsetPath, pointAt, reversePath, type RoadPath } from './path'

/**
 * Replayed vehicles for testing and the demo. Nobody drives to test FogLine:
 * these synthetic traces stand in for real GPS, so the brake-to-alert path can
 * be shown and tested safely (FogLine rule 1).
 */

export interface SpeedProfile {
  /** Cruising speed before braking. */
  cruiseKmh: number
  /** When this vehicle brakes, seconds after the replay starts. Omit to never brake. */
  brakeAtS?: number
  /** Deceleration while braking, in g. */
  brakeG?: number
  /** Speed after braking. */
  endKmh?: number
}

export interface Vehicle {
  id: string
  label: string
  path: RoadPath
  /** Distance along the path at the start of the replay. */
  startM: number
  speed: SpeedProfile
  /** Whether this vehicle is expected to be warned; used by the tests and shown in the demo. */
  expectAlert: boolean
}

export interface Scenario {
  id: string
  title: string
  place: string
  fogBand: FogBand
  wet: boolean
  postedLimitKmh: number
  durationS: number
  vehicles: Vehicle[]
}

export interface VehicleState {
  tS: number
  position: LatLon
  headingDeg: number
  speedKmh: number
  decelG: number
}

/** Kinematics of one vehicle at time t: cruise, then brake at a constant rate to its end speed. */
export function vehicleStateAt(v: Vehicle, tS: number): VehicleState {
  const cruise = v.speed.cruiseKmh / 3.6
  const brakeAt = v.speed.brakeAtS ?? Infinity
  const a = (v.speed.brakeG ?? 0.5) * GRAVITY_MS2
  const end = (v.speed.endKmh ?? 0) / 3.6
  const brakeDurationS = (cruise - end) / a
  let sM: number
  let speed: number
  let decelG = 0
  if (tS <= brakeAt) {
    sM = cruise * tS
    speed = cruise
  } else if (tS <= brakeAt + brakeDurationS) {
    const dt = tS - brakeAt
    sM = cruise * brakeAt + cruise * dt - 0.5 * a * dt * dt
    speed = cruise - a * dt
    decelG = a / GRAVITY_MS2
  } else {
    const dt = tS - brakeAt - brakeDurationS
    sM = cruise * brakeAt + (cruise * cruise - end * end) / (2 * a) + end * dt
    speed = end
  }
  const { position, headingDeg } = pointAt(v.path, v.startM + sM)
  return { tS, position, headingDeg, speedKmh: speed * 3.6, decelG }
}

// ---- Scenario 1: Yamuna Expressway, dense fog at night ----

const expressway = buildPath({ lat: 28.3501, lon: 77.5402 }, 150, [
  { kind: 'straight', lengthM: 6_000 },
])
// The other carriageway runs 20 m away in the opposite direction: inside the
// 30 m GPS tolerance on purpose, so only the direction check keeps it quiet.
const oppositeCarriageway = reversePath(offsetPath(expressway, -20))

export const EXPRESSWAY: Scenario = {
  id: 'expressway',
  title: 'Yamuna Expressway, 2 AM',
  place: 'North Indian plains',
  fogBand: '25-50',
  wet: false,
  postedLimitKmh: 100,
  durationS: 40,
  vehicles: [
    {
      id: 'A',
      label: 'Car A (brakes)',
      path: expressway,
      startM: 1_000,
      speed: { cruiseKmh: 80, brakeAtS: 15, brakeG: 0.55, endKmh: 10 },
      expectAlert: false,
    },
    {
      id: 'B',
      label: 'Car B (400 m behind)',
      path: expressway,
      startM: 600,
      speed: { cruiseKmh: 80, brakeAtS: 23, brakeG: 0.3, endKmh: 20 },
      expectAlert: true,
    },
    {
      id: 'C',
      label: 'Car C (other carriageway)',
      path: oppositeCarriageway,
      // Drives past car A's trail between about 16 s and 31 s.
      startM: 4_300,
      speed: { cruiseKmh: 80 },
      expectAlert: false,
    },
  ],
}

// ---- Scenario 2: Nilgiris ghat road with hairpin bends, mist and drizzle ----

// Up the hill: three straights joined by two 180-degree hairpins, loops 60 m apart.
const ghat = buildPath({ lat: 11.3521, lon: 76.7941 }, 20, [
  { kind: 'straight', lengthM: 500 },
  { kind: 'turn', turnDeg: -180, radiusM: 30 },
  { kind: 'straight', lengthM: 500 },
  { kind: 'turn', turnDeg: 180, radiusM: 30 },
  { kind: 'straight', lengthM: 800 },
])

export const GHAT: Scenario = {
  id: 'ghat',
  title: 'Mettupalayam to Ooty ghat road, 11 PM',
  place: 'Nilgiris, Tamil Nadu',
  fogBand: '50-100',
  wet: true,
  postedLimitKmh: 40,
  durationS: 40,
  vehicles: [
    {
      id: 'A',
      label: 'Bus A (brakes after the hairpin)',
      path: ghat,
      startM: 1_100,
      speed: { cruiseKmh: 40, brakeAtS: 15, brakeG: 0.45, endKmh: 5 },
      expectAlert: false,
    },
    {
      id: 'B',
      label: 'Car B (behind, round the bend)',
      path: ghat,
      startM: 700,
      speed: { cruiseKmh: 40, brakeAtS: 26, brakeG: 0.3, endKmh: 10 },
      expectAlert: true,
    },
    {
      id: 'C',
      label: 'Car C (coming down the hill)',
      path: reversePath(ghat),
      // Starts above bus A and drives down through its trail.
      startM: 300,
      speed: { cruiseKmh: 35 },
      expectAlert: false,
    },
  ],
}

export const SCENARIOS: Record<string, Scenario> = { expressway: EXPRESSWAY, ghat: GHAT }
