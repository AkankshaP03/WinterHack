import type { Hazard } from '../core/types'

/**
 * How hazards travel between phones. The Pile-up Shield core never knows
 * which transport is in use: the local bus runs the two-tab demo with no
 * backend, and the AppSync bus runs on AWS. Swapping transports changes only
 * which adapter is created (design doc 15.5).
 */
export interface HazardBus {
  /** Sends a hazard to every phone listening to its geohash cell. */
  publish(hazard: Hazard): Promise<void>
  /**
   * Listens for hazards in the given geohash cells. Returns a function that
   * stops listening. Call again with new cells as the phone moves.
   */
  subscribe(cells: string[], onHazard: (hazard: Hazard) => void): () => void
}
