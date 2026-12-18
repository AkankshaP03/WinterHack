import { SCENARIOS } from './replay/scenarios'
import { DriveScreen } from './ui/DriveScreen'
import { FogScreen } from './ui/FogScreen'
import { Setup } from './ui/Setup'
import { SplitDemo } from './ui/SplitDemo'

/** Routes by URL: ?fog, ?split=<scenario>, ?scenario=&car=&t0=, or the start screen. */
export default function App() {
  const params = new URLSearchParams(window.location.search)

  if (params.has('fog')) return <FogScreen />

  const split = SCENARIOS[params.get('split') ?? '']
  if (split) return <SplitDemo scenario={split} />

  const scenario = SCENARIOS[params.get('scenario') ?? '']
  const vehicle = scenario?.vehicles.find((v) => v.id === params.get('car'))
  const t0Ms = Number(params.get('t0'))
  if (scenario && vehicle && Number.isFinite(t0Ms) && t0Ms > 0) {
    return (
      <DriveScreen
        scenario={scenario}
        vehicle={vehicle}
        t0Ms={t0Ms}
        muted={params.get('muted') === '1'}
      />
    )
  }

  return <Setup />
}
