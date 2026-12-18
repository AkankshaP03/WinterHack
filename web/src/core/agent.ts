import { createBrakeDetector, type BrakeEvent } from './brake'
import { GEOHASH_PRECISION, HAZARD_TTL_MS } from './constants'
import { encodeGeohash, geohashWithNeighbours } from './geo'
import { decideAlert } from './hazard'
import { appendToTrail, trailForReport } from './trail'
import type { FogBand, Hazard, LatLon } from './types'

export interface Fix {
  tMs: number
  position: LatLon
  headingDeg: number
  speedKmh: number
  decelG?: number
}

export interface Alert {
  hazard: Hazard
  distanceM: number
  /** Hard brake on the other phone to this alert, ms. */
  brakeToAlertMs: number
}

export interface FixResult {
  /** A hazard this phone should report, if it just braked hard. */
  report: Hazard | null
  /** New alerts for this driver; each hazard alerts at most once. */
  alerts: Alert[]
}

/**
 * Everything one phone does for the Pile-up Shield, with no browser or AWS
 * code: keep a breadcrumb trail, detect hard brakes, hold hazards heard from
 * other phones, and decide when to warn. Network and UI code wrap this.
 */
export class PhoneAgent {
  readonly reporterId: string
  private trail: LatLon[]
  private readonly detectBrake = createBrakeDetector()
  private readonly hazards = new Map<string, Hazard>()
  private readonly alerted = new Set<string>()
  private last: Fix | null = null
  private seq = 0

  constructor(reporterId: string, initialTrail: LatLon[] = []) {
    this.reporterId = reporterId
    this.trail = initialTrail
  }

  /** Geohash cells this phone should listen to right now. */
  listeningCells(): string[] {
    return this.last ? geohashWithNeighbours(this.last.position, GEOHASH_PRECISION) : []
  }

  /**
   * A hazard heard from the network. It is checked straight away against the
   * last known position, so the alert does not wait for the next GPS fix, and
   * then kept until it expires, so a car still far back is warned once it
   * gets close.
   */
  receive(hazard: Hazard, nowMs: number): Alert[] {
    if (hazard.reporterId === this.reporterId) return []
    const existing = this.hazards.get(hazard.id)
    if (!existing || hazard.reports > existing.reports) this.hazards.set(hazard.id, hazard)
    return this.last ? this.checkAlerts({ ...this.last, tMs: nowMs }) : []
  }

  /** Processes one GPS and motion fix. */
  onFix(fix: Fix, fogBand: FogBand): FixResult {
    this.last = fix
    this.trail = appendToTrail(this.trail, fix.position)
    const brake = this.detectBrake({ tMs: fix.tMs, speedKmh: fix.speedKmh, decelG: fix.decelG })
    const report = brake ? this.buildReport(fix, brake, fogBand) : null
    return { report, alerts: this.checkAlerts(fix) }
  }

  private buildReport(fix: Fix, brake: BrakeEvent, fogBand: FogBand): Hazard {
    this.seq += 1
    return {
      id: `${this.reporterId}-${brake.tMs}-${this.seq}`,
      reporterId: this.reporterId,
      lat: fix.position.lat,
      lon: fix.position.lon,
      headingDeg: fix.headingDeg,
      speedBeforeKmh: Math.round(brake.speedBeforeKmh),
      speedAfterKmh: Math.round(brake.speedAfterKmh),
      fogBand,
      trail: trailForReport(this.trail, fix.position),
      createdAtMs: brake.tMs,
      reports: 1,
    }
  }

  private checkAlerts(fix: Fix): Alert[] {
    const alerts: Alert[] = []
    for (const [id, hazard] of this.hazards) {
      if (fix.tMs - hazard.createdAtMs > HAZARD_TTL_MS) {
        this.hazards.delete(id)
        continue
      }
      if (this.alerted.has(id)) continue
      const decision = decideAlert(hazard, {
        reporterId: this.reporterId,
        position: fix.position,
        headingDeg: fix.headingDeg,
        nowMs: fix.tMs,
      })
      if (decision.alert) {
        this.alerted.add(id)
        alerts.push({
          hazard,
          distanceM: decision.distanceM,
          brakeToAlertMs: fix.tMs - hazard.createdAtMs,
        })
      }
    }
    return alerts
  }
}

/** The geohash cell a hazard is stored and broadcast under. */
export const hazardCell = (h: Hazard): string => encodeGeohash(h, GEOHASH_PRECISION)
