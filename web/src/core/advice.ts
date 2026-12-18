import { safeSpeedKmh } from './safeSpeed'
import type { FogBand } from './types'

export type DriveState = 'clear' | 'caution' | 'danger'

/** Screen state for a visibility band (design doc 5.1). */
export function driveStateFor(band: FogBand): DriveState {
  if (band === 'over200') return 'clear'
  if (band === 'under25' || band === '25-50') return 'danger'
  return 'caution'
}

const BAND_LABEL: Record<FogBand, string> = {
  under25: 'under 25 m',
  '25-50': '25 to 50 m',
  '50-100': '50 to 100 m',
  '100-200': '100 to 200 m',
  over200: 'over 200 m',
}

export const bandLabel = (band: FogBand) => BAND_LABEL[band]

export interface Advice {
  state: DriveState
  safeSpeedKmh: number
  /** What the voice says when the band changes; null means stay quiet. */
  spoken: string | null
}

/** Everything the drive screen shows and says for the current conditions. */
export function adviceFor(band: FogBand, wet: boolean, postedLimitKmh: number): Advice {
  const state = driveStateFor(band)
  const speed = safeSpeedKmh(band, wet, postedLimitKmh)
  const spoken =
    state === 'clear'
      ? null
      : state === 'danger'
        ? `Dense fog. Slow to ${speed}. Fog lights on.`
        : `Fog ahead. Visibility ${bandLabel(band)}. Keep below ${speed}.`
  return { state, safeSpeedKmh: speed, spoken }
}

/** The spoken hazard warning. */
export const hazardLine = (distanceM: number) =>
  `Stopped traffic ahead, ${distanceM} metres. Brake gently.`
