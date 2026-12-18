import { GRAVITY_MS2, MU_DAMP, MU_WET, REACTION_TIME_S, SPEED_ROUNDING_KMH } from './constants'
import type { FogBand } from './types'

/**
 * The visibility, in metres, that each band's advice is based on. Each value
 * sits at or below the band's lower edge, so the advice is for the worst
 * visibility the band allows. 'over200' has no fog limit.
 */
export const BAND_DESIGN_DISTANCE_M: Record<FogBand, number | null> = {
  under25: 20,
  '25-50': 25,
  '50-100': 50,
  '100-200': 100,
  over200: null,
}

/**
 * Stopping distance at a speed: reaction distance plus braking distance,
 * d = v*t + v^2 / (2*mu*g).
 */
export function stoppingDistanceM(speedKmh: number, mu: number): number {
  const v = speedKmh / 3.6
  return v * REACTION_TIME_S + (v * v) / (2 * mu * GRAVITY_MS2)
}

/**
 * The highest speed whose stopping distance fits inside the visibility.
 * Solves v^2/(2*mu*g) + t*v - d = 0 for v, then rounds down to the advice step
 * so the number spoken is never faster than the physics allows.
 */
export function maxSpeedForVisibilityKmh(visibilityM: number, mu: number): number {
  const a = 1 / (2 * mu * GRAVITY_MS2)
  const b = REACTION_TIME_S
  const vMs = (-b + Math.sqrt(b * b + 4 * a * visibilityM)) / (2 * a)
  const kmh = vMs * 3.6
  return Math.floor(kmh / SPEED_ROUNDING_KMH) * SPEED_ROUNDING_KMH
}

/**
 * Safe speed for a band. Wet roads use lower friction. The posted limit always
 * wins when it is lower; on ghat roads it often is.
 */
export function safeSpeedKmh(band: FogBand, wet: boolean, postedLimitKmh: number): number {
  const designM = BAND_DESIGN_DISTANCE_M[band]
  if (designM === null) return postedLimitKmh
  const physicsKmh = maxSpeedForVisibilityKmh(designM, wet ? MU_WET : MU_DAMP)
  return Math.min(physicsKmh, postedLimitKmh)
}
