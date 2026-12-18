import {
  HAZARD_MERGE_DISTANCE_M,
  HAZARD_MERGE_WINDOW_MS,
  HAZARD_TTL_MS,
  MAX_PLAUSIBLE_SPEED_KMH,
  TRAIL_HEADING_TOLERANCE_DEG,
  TRAIL_MAX_POINTS,
} from './constants'
import { distanceM, headingDiffDeg } from './geo'
import { isFollowingOnTrail } from './trail'
import { FOG_BANDS, type Hazard, type LatLon } from './types'

const isLatLon = (p: unknown): p is LatLon =>
  typeof p === 'object' &&
  p !== null &&
  Number.isFinite((p as LatLon).lat) &&
  Number.isFinite((p as LatLon).lon) &&
  Math.abs((p as LatLon).lat) <= 90 &&
  Math.abs((p as LatLon).lon) <= 180

const isSpeed = (v: unknown) => typeof v === 'number' && v >= 0 && v <= MAX_PLAUSIBLE_SPEED_KMH

/**
 * Checks a hazard from the network before it is trusted. Anything malformed or
 * implausible is dropped rather than shown, so a bad message can never put a
 * false alert or a crash on a driver's screen. The backend applies the same rules.
 */
export function parseHazard(value: unknown): Hazard | null {
  if (typeof value !== 'object' || value === null) return null
  const h = value as Hazard
  const ok =
    typeof h.id === 'string' &&
    h.id.length > 0 &&
    h.id.length <= 64 &&
    typeof h.reporterId === 'string' &&
    isLatLon(h) &&
    Number.isFinite(h.headingDeg) &&
    isSpeed(h.speedBeforeKmh) &&
    isSpeed(h.speedAfterKmh) &&
    FOG_BANDS.includes(h.fogBand) &&
    Array.isArray(h.trail) &&
    h.trail.length >= 2 &&
    h.trail.length <= TRAIL_MAX_POINTS &&
    h.trail.every(isLatLon) &&
    Number.isFinite(h.createdAtMs) &&
    Number.isInteger(h.reports) &&
    h.reports >= 1
  return ok ? h : null
}

export interface ReceiverState {
  reporterId: string
  position: LatLon
  headingDeg: number
  nowMs: number
}

export type AlertDecision =
  | { alert: true; distanceM: number }
  | { alert: false; reason: 'own-report' | 'expired' | 'not-behind' }

/** Decides whether this phone should warn its driver about a hazard. */
export function decideAlert(hazard: Hazard, me: ReceiverState): AlertDecision {
  if (hazard.reporterId === me.reporterId) return { alert: false, reason: 'own-report' }
  if (me.nowMs - hazard.createdAtMs > HAZARD_TTL_MS) return { alert: false, reason: 'expired' }
  const { following, alongToHazardM } = isFollowingOnTrail(hazard.trail, me.position, me.headingDeg)
  if (!following) return { alert: false, reason: 'not-behind' }
  return { alert: true, distanceM: alongToHazardM }
}

/** Rounds a distance for speech, so the voice says "400 metres", not "387". */
export function roundDistanceForSpeechM(distanceM: number): number {
  if (distanceM < 100) return Math.max(10, Math.round(distanceM / 10) * 10)
  return Math.round(distanceM / 50) * 50
}

/**
 * Finds a stored hazard that a new report should be merged into: the same
 * report retried (same id), or another car braking at the same spot, in the
 * same direction, within a minute. Merging keeps one alert per pile-up
 * instead of one per car, and the report count shows how sure we are.
 */
export function findMergeTarget(stored: readonly Hazard[], incoming: Hazard): Hazard | null {
  const sameId = stored.find((h) => h.id === incoming.id)
  if (sameId) return sameId
  return (
    stored.find(
      (h) =>
        Math.abs(incoming.createdAtMs - h.createdAtMs) <= HAZARD_MERGE_WINDOW_MS &&
        distanceM(h, incoming) <= HAZARD_MERGE_DISTANCE_M &&
        headingDiffDeg(h.headingDeg, incoming.headingDeg) <= TRAIL_HEADING_TOLERANCE_DEG,
    ) ?? null
  )
}
