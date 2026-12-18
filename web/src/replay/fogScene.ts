import { HAZE_FRAME_WIDTH_PX } from '../core/constants'
import type { Frame } from '../core/haze'

/**
 * A physics-based fog simulator: renders a night dashcam view of a highway
 * with a car ahead, seen through fog of a known visibility. It stands in for
 * dashcam footage, so the haze score can be calibrated, tested and demoed
 * without filming on a road (FogLine rule 1).
 *
 * Fog follows Koschmieder's law. Light from an object d metres away is
 * attenuated by t = exp(-beta * d), with beta = 3.912 / visibility (the
 * distance at which contrast falls to 2%). The fog adds its own glow,
 * airlight * (1 - t). At night that glow comes from the car's own headlights
 * and street lights, so it only builds up over the first LIT_RANGE_M metres.
 */

const CAMERA_HEIGHT_M = 1.3
const HORIZON_FRACTION = 0.42
const LANE_HALF_WIDTH_M = 1.75
const CARRIAGEWAY_EDGE_M = 5.25
const DASH_PERIOD_M = 12
const CAR_AHEAD_M = 45
const CAR_WIDTH_M = 1.8
const CAR_HEIGHT_M = 1.4
const LIT_RANGE_M = 40
/** Headlight-lit fog: a cool grey. */
const AIRLIGHT: [number, number, number] = [150, 155, 160]

/** Cheap deterministic per-pixel noise for asphalt texture, -1 to 1. */
function noise(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) & 0xffff) / 0x8000 - 1
}

export function renderFogScene(
  visibilityM: number,
  /** Seconds of driving, so the lane dashes move. */
  tS = 0,
  width = HAZE_FRAME_WIDTH_PX,
  height = Math.round((width * 9) / 16),
): Frame {
  const data = new Uint8ClampedArray(width * height * 4)
  const beta = 3.912 / visibilityM
  const focalPx = width * 0.8
  const cx = width / 2
  const horizon = height * HORIZON_FRACTION
  const travelledM = tS * 20 // about 70 km/h
  const glow = (d: number) => 1 - Math.exp(-beta * Math.min(d, LIT_RANGE_M))

  // The car ahead on screen.
  const carBottom = horizon + (CAMERA_HEIGHT_M * focalPx) / CAR_AHEAD_M
  const carTop = carBottom - (CAR_HEIGHT_M * focalPx) / CAR_AHEAD_M
  const carHalf = (CAR_WIDTH_M / 2) * (focalPx / CAR_AHEAD_M)

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let rgb: [number, number, number]
      let d: number
      const onCar = y >= carTop && y <= carBottom && Math.abs(x - cx) <= carHalf
      if (onCar) {
        d = CAR_AHEAD_M
        const lightRow =
          y > carTop + (carBottom - carTop) * 0.45 && y < carTop + (carBottom - carTop) * 0.65
        const lightCol = Math.abs(Math.abs(x - cx) - carHalf * 0.8) < carHalf * 0.15
        rgb = lightRow && lightCol ? [255, 30, 30] : [18, 18, 20]
      } else if (y <= horizon + 0.5) {
        // Night sky and far treeline: black, all fog glow.
        d = Infinity
        rgb = [4, 5, 10]
      } else {
        d = (CAMERA_HEIGHT_M * focalPx) / (y - horizon)
        const lateralM = ((x - cx) * d) / focalPx
        const along = d + travelledM
        const absLat = Math.abs(lateralM)
        const nz = noise(x, y) * 6
        // Headlights light the road close in, fading with distance.
        const lit = 1 + 2.5 * Math.exp(-d / 18)
        if (absLat > CARRIAGEWAY_EDGE_M + 0.5) {
          rgb = [8 * lit + nz, 12 * lit + nz, 6 * lit + nz] // dark verge
        } else if (Math.abs(lateralM - LANE_HALF_WIDTH_M) < 0.08 && along % DASH_PERIOD_M < 5) {
          rgb = [70 * lit, 70 * lit, 65 * lit] // lane dashes
        } else if (
          Math.abs(absLat - CARRIAGEWAY_EDGE_M) < 0.1 ||
          Math.abs(lateralM + LANE_HALF_WIDTH_M) < 0.08
        ) {
          rgb = [65 * lit, 62 * lit, 50 * lit] // edge lines
        } else {
          rgb = [14 * lit + nz, 14 * lit + nz, 16 * lit + nz] // asphalt
        }
      }
      const t = Number.isFinite(d) ? Math.exp(-beta * d) : 0
      const a = glow(d)
      const i = (y * width + x) * 4
      data[i] = rgb[0] * t + AIRLIGHT[0] * a
      data[i + 1] = rgb[1] * t + AIRLIGHT[1] * a
      data[i + 2] = rgb[2] * t + AIRLIGHT[2] * a
      data[i + 3] = 255
    }
  }
  return { width, height, data }
}

/**
 * The demo drive: clear, fog rolling in, dense fog, then lifting. Matches aha
 * moment 2 in the design doc ("visibility drops from 120 m to 35 m").
 * Interpolated on a log scale, as fog thickens multiplicatively.
 */
const PROFILE: [tS: number, visibilityM: number][] = [
  [0, 400],
  [8, 400],
  [20, 120],
  [32, 35],
  [44, 18],
  [52, 18],
  [66, 400],
  [72, 400],
]
export const FOG_PROFILE_DURATION_S = PROFILE[PROFILE.length - 1]![0]

export function simulatedVisibilityM(tS: number): number {
  const t = ((tS % FOG_PROFILE_DURATION_S) + FOG_PROFILE_DURATION_S) % FOG_PROFILE_DURATION_S
  for (let i = 1; i < PROFILE.length; i++) {
    const [t1, v1] = PROFILE[i]!
    const [t0, v0] = PROFILE[i - 1]!
    if (t <= t1) {
      const f = (t - t0) / (t1 - t0)
      return Math.exp(Math.log(v0) + f * (Math.log(v1) - Math.log(v0)))
    }
  }
  return PROFILE[0]![1]
}
