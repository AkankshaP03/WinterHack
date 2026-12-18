import { bearingDeg, destination, distanceM } from '../core/geo'
import type { LatLon } from '../core/types'

/** One piece of a synthetic road: a straight, or a turn of constant radius. */
export type Leg =
  | { kind: 'straight'; lengthM: number }
  /** Positive turnDeg turns right (clockwise), negative turns left. */
  | { kind: 'turn'; turnDeg: number; radiusM: number }

export interface RoadPath {
  points: LatLon[]
  /** Cumulative distance from the start to each point. */
  cumM: number[]
  lengthM: number
}

const STEP_M = 5

/** Builds a road as a dense polyline, so replayed vehicles follow curves smoothly. */
export function buildPath(start: LatLon, startBearingDeg: number, legs: Leg[]): RoadPath {
  const points: LatLon[] = [start]
  let pos = start
  let heading = startBearingDeg
  for (const leg of legs) {
    if (leg.kind === 'straight') {
      const steps = Math.max(1, Math.round(leg.lengthM / STEP_M))
      for (let i = 0; i < steps; i++) {
        pos = destination(pos, heading, leg.lengthM / steps)
        points.push(pos)
      }
    } else {
      const arcM = (Math.abs(leg.turnDeg) * Math.PI * leg.radiusM) / 180
      const steps = Math.max(2, Math.round(arcM / STEP_M))
      const dHeading = leg.turnDeg / steps
      const chordM = 2 * leg.radiusM * Math.sin((Math.abs(dHeading) * Math.PI) / 360)
      for (let i = 0; i < steps; i++) {
        pos = destination(pos, heading + dHeading / 2, chordM)
        heading += dHeading
        points.push(pos)
      }
    }
  }
  const cumM = [0]
  for (let i = 1; i < points.length; i++)
    cumM.push(cumM[i - 1]! + distanceM(points[i - 1]!, points[i]!))
  return { points, cumM, lengthM: cumM[cumM.length - 1]! }
}

/** Position and direction of travel at a distance along the path. */
export function pointAt(path: RoadPath, sM: number): { position: LatLon; headingDeg: number } {
  const s = Math.max(0, Math.min(path.lengthM, sM))
  let i = path.cumM.findIndex((c) => c >= s)
  if (i <= 0) i = 1
  const a = path.points[i - 1]!
  const b = path.points[i]!
  const segM = path.cumM[i]! - path.cumM[i - 1]!
  const f = segM === 0 ? 0 : (s - path.cumM[i - 1]!) / segM
  return {
    position: { lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f },
    headingDeg: bearingDeg(a, b),
  }
}

/** A copy of the path shifted sideways, e.g. the opposite carriageway. Positive is to the right. */
export function offsetPath(path: RoadPath, offsetM: number): RoadPath {
  const points = path.points.map((p, i) => {
    const next = path.points[Math.min(i + 1, path.points.length - 1)]!
    const prev = path.points[Math.max(i - 1, 0)]!
    const heading = bearingDeg(prev, next)
    return destination(p, heading + 90, offsetM)
  })
  const cumM = [0]
  for (let i = 1; i < points.length; i++)
    cumM.push(cumM[i - 1]! + distanceM(points[i - 1]!, points[i]!))
  return { points, cumM, lengthM: cumM[cumM.length - 1]! }
}

/** The same road driven the other way. */
export function reversePath(path: RoadPath): RoadPath {
  const points = [...path.points].reverse()
  const cumM = [0]
  for (let i = 1; i < points.length; i++)
    cumM.push(cumM[i - 1]! + distanceM(points[i - 1]!, points[i]!))
  return { points, cumM, lengthM: cumM[cumM.length - 1]! }
}
