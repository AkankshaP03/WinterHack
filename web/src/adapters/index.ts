import { Amplify } from 'aws-amplify'
import { createAppSyncHazardBus } from './appSyncHazardBus'
import type { HazardBus } from './hazardBus'
import { createLocalHazardBus } from './localHazardBus'

/**
 * amplify_outputs.json is written by `npx ampx sandbox` or an Amplify Hosting
 * build and is not committed. import.meta.glob returns an empty object when
 * the file is missing, so the app still builds and runs on the local bus.
 */
const outputsModules = import.meta.glob<{ default: Record<string, unknown> }>(
  '../../../amplify_outputs.json',
  { eager: true },
)
const outputs = Object.values(outputsModules)[0]?.default

let configured = false

/** Which transport the app is using, shown on screen so the demo is honest about it. */
export type BusKind = 'aws' | 'local'

/**
 * Picks the hazard transport: AWS AppSync when the backend is deployed,
 * otherwise tabs on this computer. Add ?bus=local to force the local bus.
 */
export function createHazardBus(params: URLSearchParams): { bus: HazardBus; kind: BusKind } {
  if (outputs && params.get('bus') !== 'local') {
    if (!configured) {
      Amplify.configure(outputs)
      configured = true
    }
    return { bus: createAppSyncHazardBus(), kind: 'aws' }
  }
  return { bus: createLocalHazardBus(), kind: 'local' }
}
