import { useState } from 'react'
import type { Scenario } from '../replay/scenarios'

/** Time for the panes to load before the replay begins. */
const LEAD_MS = 4_000

/**
 * Every vehicle of a scenario side by side, each in its own pane with its own
 * Pile-up Shield, talking over the hazard bus exactly as separate phones would.
 * This is the "car behind knew first" shot for the demo video. Only car B
 * speaks, so the voices do not overlap.
 */
export function SplitDemo({ scenario }: { scenario: Scenario }) {
  const [t0Ms, setT0Ms] = useState<number | null>(null)

  if (t0Ms === null) {
    return (
      <main className="setup">
        <h1 className="setup__title">{scenario.title}</h1>
        <p className="setup__tagline">{scenario.place}</p>
        <button className="setup__start" onClick={() => setT0Ms(Date.now() + LEAD_MS)}>
          Start split-screen replay
        </button>
        <p className="setup__safety">Replayed GPS traces only. Never use FogLine while driving.</p>
      </main>
    )
  }

  return (
    <main className="split">
      {scenario.vehicles.map((v) => (
        <iframe
          key={v.id}
          className="split__pane"
          title={v.label}
          src={`?${new URLSearchParams({
            scenario: scenario.id,
            car: v.id,
            t0: String(t0Ms),
            muted: v.id === 'B' ? '0' : '1',
          })}`}
        />
      ))}
    </main>
  )
}
