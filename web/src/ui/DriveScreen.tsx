import { useMemo } from 'react'
import { createHazardBus } from '../adapters'
import { createBrowserVoice, silentVoice } from '../adapters/voice'
import { bandLabel } from '../core/advice'
import { BRAKE_TO_ALERT_TARGET_MS } from '../core/constants'
import type { Scenario, Vehicle } from '../replay/scenarios'
import { useReplayDrive } from './useReplayDrive'

interface Props {
  scenario: Scenario
  vehicle: Vehicle
  t0Ms: number
  muted: boolean
}

/**
 * The one glanceable screen a driver sees (design doc 5.1). The safe speed is
 * the biggest element; the only animation is the hazard flash.
 */
export function DriveScreen({ scenario, vehicle, t0Ms, muted }: Props) {
  const { bus, kind } = useMemo(
    () => createHazardBus(new URLSearchParams(window.location.search)),
    [],
  )
  const voice = useMemo(() => (muted ? silentVoice : createBrowserVoice()), [muted])
  const view = useReplayDrive(scenario, vehicle, t0Ms, bus, voice)
  const alert = view.activeAlert

  return (
    <main className={`drive drive--${alert ? 'hazard' : view.advice.state}`}>
      <header className="drive__header">
        <span className="drive__vehicle">{vehicle.label}</span>
        <span className="drive__place">{scenario.title}</span>
      </header>

      {view.phase === 'waiting' && (
        <p className="drive__notice">Replay starts in {view.secondsToStart} s</p>
      )}

      {alert ? (
        <section className="hazard" role="alert">
          <p className="hazard__title">Stopped traffic ahead</p>
          <p className="hazard__distance">{Math.round(alert.distanceM)} m</p>
          <p className="hazard__latency">
            Warned {alert.alert.brakeToAlertMs} ms after the vehicle ahead braked
            {alert.alert.brakeToAlertMs <= BRAKE_TO_ALERT_TARGET_MS ? ' (target under 2 s)' : ''}
          </p>
        </section>
      ) : (
        <section className="advice">
          <p className="advice__label">Safe speed</p>
          <p className="advice__speed">{view.advice.safeSpeedKmh}</p>
          <p className="advice__unit">km/h</p>
          <p className="advice__band">
            Visibility {bandLabel(scenario.fogBand)}
            {scenario.wet ? ' · wet road' : ''}
          </p>
        </section>
      )}

      <footer className="drive__footer">
        <span>Speed {view.speedKmh} km/h</span>
        <span>
          {kind === 'aws' ? 'Hazards via AWS AppSync' : 'Hazards via this computer (no backend)'}
        </span>
        {view.braked && <span className="drive__reported">Hard brake reported to cars behind</span>}
        {view.phase === 'finished' && <span>Replay finished</span>}
      </footer>
    </main>
  )
}
