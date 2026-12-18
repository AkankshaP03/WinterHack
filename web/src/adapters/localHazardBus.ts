import { hazardCell } from '../core/agent'
import { parseHazard } from '../core/hazard'
import type { Hazard } from '../core/types'
import type { HazardBus } from './hazardBus'

const CHANNEL = 'fogline-hazards'

/**
 * A hazard bus between browser tabs on one computer, using BroadcastChannel.
 * It stands in for AppSync so the two-tab replay demo needs no AWS account.
 * Like the real backend, it delivers a hazard only to phones listening to the
 * hazard's geohash cell, and it validates every message it receives.
 */
export function createLocalHazardBus(): HazardBus {
  const channel = new BroadcastChannel(CHANNEL)
  return {
    async publish(hazard) {
      channel.postMessage(hazard)
    },
    subscribe(cells, onHazard: (hazard: Hazard) => void) {
      const listening = new Set(cells)
      const handler = (event: MessageEvent<unknown>) => {
        const hazard = parseHazard(event.data)
        if (hazard && listening.has(hazardCell(hazard))) onHazard(hazard)
      }
      channel.addEventListener('message', handler)
      return () => channel.removeEventListener('message', handler)
    },
  }
}
