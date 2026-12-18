import {
  BRAKE_COOLDOWN_MS,
  BRAKE_DECEL_G,
  BRAKE_DECEL_MIN_MS,
  BRAKE_DROP_WINDOW_MS,
  BRAKE_MIN_SPEED_KMH,
  BRAKE_SPEED_DROP_KMH,
} from './constants'

/** One reading from the phone's sensors. */
export interface MotionSample {
  tMs: number
  /** GPS speed. */
  speedKmh: number
  /**
   * Deceleration along the direction of travel, in g (positive means slowing).
   * Optional: replayed GPS traces and some phones only give speed.
   */
  decelG?: number
}

export interface BrakeEvent {
  tMs: number
  speedBeforeKmh: number
  speedAfterKmh: number
  reason: 'speed-drop' | 'deceleration'
}

/**
 * Detects hard braking from a stream of motion samples (design doc 6.2).
 * A hard brake needs the vehicle to have been moving above
 * BRAKE_MIN_SPEED_KMH, then either a GPS speed drop of BRAKE_SPEED_DROP_KMH
 * within BRAKE_DROP_WINDOW_MS, or deceleration of BRAKE_DECEL_G held for
 * BRAKE_DECEL_MIN_MS. Requiring a sustained signal filters out potholes and
 * speed breakers. After a report it stays quiet for BRAKE_COOLDOWN_MS so one
 * stop produces one hazard.
 */
export function createBrakeDetector() {
  let window: MotionSample[] = []
  let decelSinceMs: number | null = null
  let lastEventMs = -Infinity

  return function push(sample: MotionSample): BrakeEvent | null {
    window.push(sample)
    window = window.filter((s) => sample.tMs - s.tMs <= BRAKE_DROP_WINDOW_MS)

    if (sample.decelG !== undefined && sample.decelG >= BRAKE_DECEL_G) {
      decelSinceMs ??= sample.tMs
    } else {
      decelSinceMs = null
    }

    if (sample.tMs - lastEventMs < BRAKE_COOLDOWN_MS) return null

    const fastest = window.reduce((max, s) => (s.speedKmh > max.speedKmh ? s : max), window[0]!)
    if (fastest.speedKmh <= BRAKE_MIN_SPEED_KMH) return null

    let reason: BrakeEvent['reason'] | null = null
    if (fastest.speedKmh - sample.speedKmh >= BRAKE_SPEED_DROP_KMH) reason = 'speed-drop'
    else if (decelSinceMs !== null && sample.tMs - decelSinceMs >= BRAKE_DECEL_MIN_MS)
      reason = 'deceleration'
    if (!reason) return null

    lastEventMs = sample.tMs
    return {
      tMs: sample.tMs,
      speedBeforeKmh: fastest.speedKmh,
      speedAfterKmh: sample.speedKmh,
      reason,
    }
  }
}
