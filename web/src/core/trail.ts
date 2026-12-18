import {
  ALERT_RADIUS_M,
  TRAIL_HEADING_TOLERANCE_DEG,
  TRAIL_LENGTH_M,
  TRAIL_MAX_POINTS,
  TRAIL_POINT_SPACING_M,
  TRAIL_TOLERANCE_M,
} from './constants'
import { bearingDeg, distanceM, headingDiffDeg, toLocalXY } from './geo'
import type { LatLon } from './types'

/**
 * Adds the latest GPS fix to a breadcrumb trail (newest point first).
 * A new point is kept only once the vehicle has moved TRAIL_POINT_SPACING_M,
 * so a stopped vehicle does not fill its trail with one spot. The trail is
 * capped by length and by point count, matching what the backend accepts.
 */
export function appendToTrail(trail: readonly LatLon[], fix: LatLon): LatLon[] {
  const newest = trail[0]
  // Allow 1 m of slack: fixes logged exactly one spacing apart can measure a
  // hair under it in floating point, and must not be skipped.
  if (newest && distanceM(newest, fix) < TRAIL_POINT_SPACING_M - 1) return [...trail]
  const next = [fix, ...trail]
  const kept: LatLon[] = []
  let lengthM = 0
  for (let i = 0; i < next.length && kept.length < TRAIL_MAX_POINTS; i++) {
    const p = next[i]!
    if (i > 0) lengthM += distanceM(next[i - 1]!, p)
    if (lengthM > TRAIL_LENGTH_M) break
    kept.push(p)
  }
  return kept
}

/**
 * The trail reported with a hazard: the current position first, then the
 * stored breadcrumbs. The current position is always first, even if it is
 * closer than the normal spacing, because it is exactly where the brake happened.
 */
export function trailForReport(trail: readonly LatLon[], position: LatLon): LatLon[] {
  const rest = trail[0] && distanceM(trail[0], position) < 1 ? trail.slice(1) : trail
  return [position, ...rest].slice(0, TRAIL_MAX_POINTS)
}

export interface TrailMatch {
  /** Shortest distance from the receiver to the trail, metres. */
  offTrailM: number
  /** Distance from the receiver to the hazard measured along the road, metres. */
  alongToHazardM: number
  /** Direction of travel on the matched segment, degrees (older point towards newer). */
  segmentHeadingDeg: number
}

/**
 * Projects a receiver onto every segment of a hazard's trail. trail[0] is the
 * hazard; each later point is further back along the road the hazard vehicle
 * drove. Returns one match per segment, nearest the hazard first.
 */
export function matchesOnTrail(trail: readonly LatLon[], receiver: LatLon): TrailMatch[] {
  const matches: TrailMatch[] = []
  let alongBeforeSegmentM = 0
  for (let i = 0; i < trail.length - 1; i++) {
    const newer = trail[i]!
    const older = trail[i + 1]!
    const b = toLocalXY(newer, older)
    const r = toLocalXY(newer, receiver)
    const segLenSq = b.x * b.x + b.y * b.y
    const segLen = Math.sqrt(segLenSq)
    // Fraction along the segment from the newer point towards the older one, clamped to it.
    const t = segLenSq === 0 ? 0 : Math.max(0, Math.min(1, (r.x * b.x + r.y * b.y) / segLenSq))
    matches.push({
      offTrailM: Math.hypot(r.x - t * b.x, r.y - t * b.y),
      alongToHazardM: alongBeforeSegmentM + t * segLen,
      segmentHeadingDeg: bearingDeg(older, newer),
    })
    alongBeforeSegmentM += segLen
  }
  return matches
}

/**
 * Decides whether a receiver is behind the hazard on the same road, heading
 * the same way. This deliberately does not use a straight-line bearing to the
 * hazard: after a hairpin bend the car behind can face any compass direction.
 * Following the hazard vehicle's own trail works on straight expressways and
 * on ghat roads. Every segment is checked, not just the nearest, because on a
 * ghat road the loop above or below can pass within GPS error of the trail;
 * the direction check rejects that loop and the opposite carriageway.
 */
export function isFollowingOnTrail(
  trail: readonly LatLon[],
  receiver: LatLon,
  receiverHeadingDeg: number,
): { following: boolean; alongToHazardM: number } {
  const candidates = matchesOnTrail(trail, receiver).filter(
    (m) =>
      m.offTrailM <= TRAIL_TOLERANCE_M &&
      m.alongToHazardM <= ALERT_RADIUS_M &&
      headingDiffDeg(receiverHeadingDeg, m.segmentHeadingDeg) <= TRAIL_HEADING_TOLERANCE_DEG,
  )
  if (candidates.length === 0) return { following: false, alongToHazardM: Infinity }
  const alongToHazardM = Math.min(...candidates.map((m) => m.alongToHazardM))
  return { following: true, alongToHazardM }
}
