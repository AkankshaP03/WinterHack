/**
 * Every FogLine threshold lives here, so the web app and the backend share one
 * source of truth. Each value notes where it comes from. Change a value here,
 * never inline. See the FogLine design document, sections 6 and 9.
 */

// ---- Physics for the safe-speed advice (design doc 6.3) ----

/** Driver reaction time in seconds. 1.5 s is a common road-design figure. */
export const REACTION_TIME_S = 1.5
/** Gravitational acceleration, m/s^2. */
export const GRAVITY_MS2 = 9.81
/** Tyre-road friction on a damp road in fog. Conservative for asphalt. */
export const MU_DAMP = 0.5
/** Tyre-road friction on a wet road (rain, or a misty ghat road). */
export const MU_WET = 0.4
/** Safe speeds are rounded down to this step so advice is never optimistic. */
export const SPEED_ROUNDING_KMH = 5

// ---- Hard-brake detection (design doc 6.2, step 1) ----

/** Below this speed a stop is ordinary city traffic, not a highway hazard. */
export const BRAKE_MIN_SPEED_KMH = 30
/** A GPS speed drop at least this large... */
export const BRAKE_SPEED_DROP_KMH = 15
/** ...within this window counts as a hard brake. */
export const BRAKE_DROP_WINDOW_MS = 2_000
/** Deceleration that counts as hard braking (about 0.45 g). */
export const BRAKE_DECEL_G = 0.45
/** The deceleration must last this long, to ignore potholes and bumps. */
export const BRAKE_DECEL_MIN_MS = 500
/** After one report, stay quiet this long so one stop is one hazard. */
export const BRAKE_COOLDOWN_MS = 10_000

// ---- Breadcrumb trail and the hairpin-safe filter (design doc 6.2) ----

/** Keep one trail point every this many metres. */
export const TRAIL_POINT_SPACING_M = 50
/** The trail covers the last this-many metres of road behind the vehicle. */
export const TRAIL_LENGTH_M = 1_500
/** Hard cap on trail points, also enforced by the backend. */
export const TRAIL_MAX_POINTS = 30
/** A receiver this close to the trail counts as being on the same road. Allows for GPS error. */
export const TRAIL_TOLERANCE_M = 30
/**
 * The receiver's heading must match the trail direction within this angle.
 * Wide enough for GPS heading noise and for 50 m segments cutting the inside
 * of a hairpin; narrow enough to reject the opposite carriageway (180 deg).
 */
export const TRAIL_HEADING_TOLERANCE_DEG = 60
/** Warn cars up to this far behind, measured along the road. */
export const ALERT_RADIUS_M = 1_500

// ---- Hazards (design doc 8.1) ----

/** Hazards expire after 10 minutes (DynamoDB TTL on the backend). */
export const HAZARD_TTL_MS = 10 * 60 * 1_000
/** Reports within this distance... */
export const HAZARD_MERGE_DISTANCE_M = 200
/** ...and this time of each other are merged into one hazard. */
export const HAZARD_MERGE_WINDOW_MS = 60 * 1_000
/** geohash precision 5 gives cells of roughly 5 km x 5 km. */
export const GEOHASH_PRECISION = 5
/** The server rejects reports whose phone clock is further than this from its own. */
export const HAZARD_MAX_CLOCK_SKEW_MS = 2 * 60 * 1_000
/** Plausibility cap for reported speeds, to reject bad or malicious input. */
export const MAX_PLAUSIBLE_SPEED_KMH = 200

// ---- Vision calls (design doc 9.1, 10) ----

/** Ask the cloud at least this often even if the haze band has not changed. */
export const ASSESS_INTERVAL_MS = 15_000
/** Never call Bedrock more than this many times a minute per phone. */
export const ASSESS_MAX_CALLS_PER_MIN = 4
/** Timeout for POST /assess before falling back to the on-device band. */
export const ASSESS_TIMEOUT_MS = 3_000

// ---- Latency target (design doc 10) ----

/** Hard brake to alert on the car behind, p95 target. */
export const BRAKE_TO_ALERT_TARGET_MS = 2_000
