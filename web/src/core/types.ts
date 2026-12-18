/** A position on the earth in decimal degrees. */
export interface LatLon {
  lat: number
  lon: number
}

/** Visibility bands shared by the on-device haze score and the Bedrock model. */
export const FOG_BANDS = ['under25', '25-50', '50-100', '100-200', 'over200'] as const
export type FogBand = (typeof FOG_BANDS)[number]

/** A hard-brake hazard as reported by one phone and broadcast to the phones behind it. */
export interface Hazard {
  /** Client-generated id, so a retried report never creates a second alert. */
  id: string
  /** Opaque id of the reporting phone for this trip, so a phone ignores its own reports. */
  reporterId: string
  lat: number
  lon: number
  headingDeg: number
  speedBeforeKmh: number
  speedAfterKmh: number
  fogBand: FogBand
  /** The reporter's road behind it, newest point first; trail[0] is where it braked. */
  trail: LatLon[]
  /** When the brake was detected, in epoch ms, used for the brake-to-alert latency. */
  createdAtMs: number
  /** How many phones reported this hazard; more reports mean more confidence. */
  reports: number
}
