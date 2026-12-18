import { useEffect, useRef, useState } from 'react'
import type { HazardBus } from '../adapters/hazardBus'
import type { Voice } from '../adapters/voice'
import { adviceFor, hazardLine, type Advice } from '../core/advice'
import { PhoneAgent, type Alert } from '../core/agent'
import { roundDistanceForSpeechM } from '../core/hazard'
import { isFollowingOnTrail } from '../core/trail'
import { vehicleStateAt, type Scenario, type Vehicle } from '../replay/scenarios'
import { seedTrail } from '../replay/simulate'

/** How often the replay produces a GPS and motion fix. Phones give GPS at about 1 Hz; 2 Hz keeps the countdown smooth. */
const TICK_MS = 500
/** An alert stays on screen at most this long. */
const ALERT_SHOW_MS = 30_000

export interface ActiveAlert {
  alert: Alert
  distanceM: number
  shownAtMs: number
}

export interface DriveView {
  phase: 'waiting' | 'driving' | 'finished'
  secondsToStart: number
  speedKmh: number
  advice: Advice
  braked: boolean
  activeAlert: ActiveAlert | null
}

/**
 * Drives one replayed phone in real time: feeds fixes to the Pile-up Shield
 * agent, publishes its hard brakes, listens for other phones' hazards, and
 * speaks alerts. All decisions stay in the core; this hook only wires time,
 * transport and voice together.
 */
export function useReplayDrive(
  scenario: Scenario,
  vehicle: Vehicle,
  t0Ms: number,
  bus: HazardBus,
  voice: Voice,
): DriveView {
  const advice = adviceFor(scenario.fogBand, scenario.wet, scenario.postedLimitKmh)
  // Lazy initial state: the clock is read once on mount, not on every render.
  const [view, setView] = useState<DriveView>(() => ({
    phase: 'waiting',
    secondsToStart: Math.max(0, Math.ceil((t0Ms - Date.now()) / 1000)),
    speedKmh: 0,
    advice,
    braked: false,
    activeAlert: null,
  }))
  const alertRef = useRef<ActiveAlert | null>(null)

  useEffect(() => {
    const agent = new PhoneAgent(`${scenario.id}-${vehicle.id}-${t0Ms}`, seedTrail(vehicle))
    let unsubscribe: (() => void) | null = null
    let cellsKey = ''
    let spokeAdvice = false
    let braked = false
    let lastFix: ReturnType<typeof vehicleStateAt> | null = null

    const showAlerts = (alerts: Alert[]) => {
      const first = alerts[0]
      if (!first) return
      alertRef.current = { alert: first, distanceM: first.distanceM, shownAtMs: Date.now() }
      voice.say(hazardLine(roundDistanceForSpeechM(first.distanceM)), true)
    }

    const listen = () => {
      const cells = agent.listeningCells()
      const key = cells.join(',')
      if (key === cellsKey) return
      cellsKey = key
      unsubscribe?.()
      unsubscribe = bus.subscribe(cells, (hazard) => showAlerts(agent.receive(hazard, Date.now())))
    }

    const tick = () => {
      const now = Date.now()
      const tS = (now - t0Ms) / 1000
      if (tS < 0) {
        setView((v) => ({ ...v, phase: 'waiting', secondsToStart: Math.ceil(-tS) }))
        return
      }
      if (tS > scenario.durationS) {
        setView((v) => ({ ...v, phase: 'finished' }))
        return
      }
      if (!spokeAdvice && advice.spoken) {
        voice.say(advice.spoken)
        spokeAdvice = true
      }
      const s = vehicleStateAt(vehicle, tS)
      lastFix = s
      const { report, alerts } = agent.onFix(
        {
          tMs: now,
          position: s.position,
          headingDeg: s.headingDeg,
          speedKmh: s.speedKmh,
          decelG: s.decelG,
        },
        scenario.fogBand,
      )
      listen()
      if (report) {
        braked = true
        void bus.publish(report)
      }
      showAlerts(alerts)

      // Keep the countdown honest: re-measure the distance along the road each tick.
      const active = alertRef.current
      if (active && lastFix) {
        const { following, alongToHazardM } = isFollowingOnTrail(
          active.alert.hazard.trail,
          lastFix.position,
          lastFix.headingDeg,
        )
        if (!following || now - active.shownAtMs > ALERT_SHOW_MS) alertRef.current = null
        else alertRef.current = { ...active, distanceM: alongToHazardM }
      }

      setView({
        phase: 'driving',
        secondsToStart: 0,
        speedKmh: Math.round(s.speedKmh),
        advice,
        braked,
        activeAlert: alertRef.current,
      })
    }

    tick()
    const timer = window.setInterval(tick, TICK_MS)
    return () => {
      window.clearInterval(timer)
      unsubscribe?.()
    }
    // advice is derived from the scenario, which is already a dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenario, vehicle, t0Ms, bus, voice])

  return view
}
