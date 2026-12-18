import {
  HAZE_BAND_MIN_SCORE,
  HAZE_BLOCKED_MAX_MEAN,
  HAZE_BLOCKED_MAX_STDDEV,
  HAZE_CLEARER_HOLD_MS,
  HAZE_PATCH_PX,
  HAZE_ROI_TOP_FRACTION,
  HAZE_SMOOTHING_ALPHA,
} from './constants'
import { FOG_BANDS, type FogBand } from './types'

/** An RGBA frame, the same layout as the browser's ImageData. */
export interface Frame {
  width: number
  height: number
  data: Uint8ClampedArray<ArrayBuffer>
}

export interface HazeReading {
  /** Mean dark channel of the road area, 0 (clear) to 1 (white-out). */
  score: number
  /** Brightness spread of the road area, grey levels. */
  stddev: number
  /** Mean brightness of the road area, grey levels. */
  mean: number
}

/**
 * Slides a min filter of the given radius along one axis of a grid. A
 * separable 2D min filter (rows then columns) costs O(n * patch) instead of
 * O(n * patch^2), which keeps a 512 px frame well under a few ms.
 */
function minFilter1D(
  src: Float32Array,
  width: number,
  height: number,
  radius: number,
  horizontal: boolean,
): Float32Array {
  const out = new Float32Array(src.length)
  const lenA = horizontal ? height : width
  const lenB = horizontal ? width : height
  for (let a = 0; a < lenA; a++) {
    for (let b = 0; b < lenB; b++) {
      let m = Infinity
      const from = Math.max(0, b - radius)
      const to = Math.min(lenB - 1, b + radius)
      for (let k = from; k <= to; k++) {
        const v = horizontal ? src[a * width + k]! : src[k * width + a]!
        if (v < m) m = v
      }
      out[horizontal ? a * width + b : b * width + a] = m
    }
  }
  return out
}

/**
 * Scores how hazy a frame looks with the dark channel prior: in a clear
 * outdoor scene almost every small patch has some pixel that is nearly black
 * in at least one colour channel. Fog adds grey-white light to everything, so
 * the darkest value in each patch rises. The mean of that dark channel over
 * the road area is the haze score.
 *
 * It is unreliable alone at night (headlight glare, street lights), which is
 * why the cloud model gives the trusted answer and the phone uses this score
 * to decide when to ask, and as the fallback (skill 5.1 to 5.3).
 */
export function hazeReading(frame: Frame): HazeReading {
  const { width, data } = frame
  const top = Math.floor(frame.height * HAZE_ROI_TOP_FRACTION)
  const height = frame.height - top
  const minRgb = new Float32Array(width * height)
  let sum = 0
  let sumSq = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = ((y + top) * width + x) * 4
      const r = data[i]!
      const g = data[i + 1]!
      const b = data[i + 2]!
      minRgb[y * width + x] = Math.min(r, g, b)
      // Rec. 601 luma, for the blocked-lens check.
      const lum = 0.299 * r + 0.587 * g + 0.114 * b
      sum += lum
      sumSq += lum * lum
    }
  }
  const radius = Math.floor(HAZE_PATCH_PX / 2)
  const dark = minFilter1D(
    minFilter1D(minRgb, width, height, radius, true),
    width,
    height,
    radius,
    false,
  )
  let darkSum = 0
  for (const v of dark) darkSum += v
  const n = width * height
  const mean = sum / n
  return {
    score: darkSum / n / 255,
    stddev: Math.sqrt(Math.max(0, sumSq / n - mean * mean)),
    mean,
  }
}

/**
 * A flat, dark frame means the lens is covered or the phone faces the
 * dashboard. A flat, bright frame is dense fog, which is handled as fog.
 */
export const isLensBlocked = (r: HazeReading) =>
  r.stddev <= HAZE_BLOCKED_MAX_STDDEV && r.mean <= HAZE_BLOCKED_MAX_MEAN

/** Maps a haze score to a visibility band. */
export function bandFromScore(score: number): FogBand {
  if (score >= HAZE_BAND_MIN_SCORE.under25) return 'under25'
  if (score >= HAZE_BAND_MIN_SCORE['25-50']) return '25-50'
  if (score >= HAZE_BAND_MIN_SCORE['50-100']) return '50-100'
  if (score >= HAZE_BAND_MIN_SCORE['100-200']) return '100-200'
  return 'over200'
}

/** Lower index means foggier. */
const fogRank = (band: FogBand) => FOG_BANDS.indexOf(band)

/** The foggier of two bands: the cautious choice when two readings disagree. */
export const foggierBand = (a: FogBand, b: FogBand): FogBand => (fogRank(a) <= fogRank(b) ? a : b)

export interface BandState {
  band: FogBand
  smoothedScore: number
  blocked: boolean
}

/**
 * Turns noisy per-frame readings into a steady band. It is deliberately
 * one-sided (FogLine rule 4): fog getting worse takes effect at once, but a
 * clearer band must hold for HAZE_CLEARER_HOLD_MS before the advised speed
 * goes up. A blocked lens never changes the band.
 */
export function createBandTracker() {
  let state: BandState | null = null
  let clearerSinceMs: number | null = null

  return function push(tMs: number, reading: HazeReading): BandState {
    if (isLensBlocked(reading)) {
      state = state
        ? { ...state, blocked: true }
        : // No earlier reading: assume the worst until the camera can see.
          { band: 'under25', smoothedScore: 1, blocked: true }
      clearerSinceMs = null
      return state
    }
    if (!state || state.blocked) {
      // First frame, or the lens just cleared: restart smoothing from this frame,
      // but never step to a clearer band than before the blockage.
      const fresh = bandFromScore(reading.score)
      state = {
        band: state ? foggierBand(state.band, fresh) : fresh,
        smoothedScore: reading.score,
        blocked: false,
      }
      clearerSinceMs = null
      return state
    }
    const smoothedScore =
      HAZE_SMOOTHING_ALPHA * reading.score + (1 - HAZE_SMOOTHING_ALPHA) * state.smoothedScore
    const candidate = bandFromScore(smoothedScore)
    let band = state.band
    if (fogRank(candidate) < fogRank(band)) {
      band = candidate
      clearerSinceMs = null
    } else if (fogRank(candidate) > fogRank(band)) {
      clearerSinceMs ??= tMs
      if (tMs - clearerSinceMs >= HAZE_CLEARER_HOLD_MS) {
        band = candidate
        clearerSinceMs = null
      }
    } else {
      clearerSinceMs = null
    }
    state = { band, smoothedScore, blocked: false }
    return state
  }
}
