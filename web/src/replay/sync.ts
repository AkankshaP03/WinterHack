/** Replays in separate tabs start together at the next 10-second mark. */
const SYNC_STEP_MS = 10_000
/** Time to switch tabs before the replay begins. */
const LEAD_MS = 3_000

export const nextSyncedStartMs = (nowMs: number) =>
  Math.ceil((nowMs + LEAD_MS) / SYNC_STEP_MS) * SYNC_STEP_MS
