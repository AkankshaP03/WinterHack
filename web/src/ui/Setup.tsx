import { useState } from 'react'
import { SCENARIOS } from '../replay/scenarios'
import { nextSyncedStartMs } from '../replay/sync'

/**
 * The start screen. Tapping Start is the one touch the app needs; it also lets
 * the browser speak. The safety line is always visible (FogLine rules 1 and 2).
 */
export function Setup() {
  const [scenarioId, setScenarioId] = useState('expressway')
  const scenario = SCENARIOS[scenarioId]!
  const [vehicleId, setVehicleId] = useState('B')

  const go = (params: Record<string, string>) => {
    window.location.search = new URLSearchParams(params).toString()
  }

  return (
    <main className="setup">
      <h1 className="setup__title">FogLine</h1>
      <p className="setup__tagline">See further than the fog.</p>

      <label className="setup__field">
        Road
        <select value={scenarioId} onChange={(e) => setScenarioId(e.target.value)}>
          {Object.values(SCENARIOS).map((s) => (
            <option key={s.id} value={s.id}>
              {s.title} ({s.place})
            </option>
          ))}
        </select>
      </label>

      <label className="setup__field">
        This phone is
        <select value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
          {scenario.vehicles.map((v) => (
            <option key={v.id} value={v.id}>
              {v.label}
            </option>
          ))}
        </select>
      </label>

      <button
        className="setup__start"
        onClick={() =>
          go({ scenario: scenarioId, car: vehicleId, t0: String(nextSyncedStartMs(Date.now())) })
        }
      >
        Start
      </button>
      <button className="setup__split" onClick={() => go({ split: scenarioId })}>
        Split-screen demo
      </button>
      <button className="setup__split" onClick={() => go({ fog: '1' })}>
        Fog camera
      </button>

      <p className="setup__safety">
        Driving aid only. You are responsible for driving safely. This build replays recorded GPS
        traces: never use it while driving.
      </p>
      <p className="setup__hint">
        Two-tab test: open this page in two tabs, pick car A in one and car B in the other, and
        press Start in both within a few seconds.
      </p>
    </main>
  )
}
