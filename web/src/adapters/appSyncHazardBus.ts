import { generateClient } from 'aws-amplify/api'
import { parseHazard } from '../core/hazard'
import type { Hazard } from '../core/types'
import type { HazardBus } from './hazardBus'

/**
 * AppSync pushes to onHazard subscribers only the fields that the reportHazard
 * mutation itself selected, so both documents select the full hazard.
 */
const HAZARD_FIELDS = `
  id
  reporterId
  geohash5
  lat
  lon
  headingDeg
  speedBeforeKmh
  speedAfterKmh
  fogBand
  trail
  createdAtMs
  reports
`

const REPORT_HAZARD = /* GraphQL */ `
  mutation ReportHazard(
    $id: ID!
    $reporterId: String!
    $lat: Float!
    $lon: Float!
    $headingDeg: Float!
    $speedBeforeKmh: Float!
    $speedAfterKmh: Float!
    $fogBand: String!
    $trail: AWSJSON!
    $createdAtMs: Float!
  ) {
    reportHazard(
      id: $id
      reporterId: $reporterId
      lat: $lat
      lon: $lon
      headingDeg: $headingDeg
      speedBeforeKmh: $speedBeforeKmh
      speedAfterKmh: $speedAfterKmh
      fogBand: $fogBand
      trail: $trail
      createdAtMs: $createdAtMs
    ) {
      ${HAZARD_FIELDS}
    }
  }
`

const ON_HAZARD = /* GraphQL */ `
  subscription OnHazard($geohashes: [String]!) {
    onHazard(geohashes: $geohashes) {
      ${HAZARD_FIELDS}
    }
  }
`

/** How long a report may take before the phone gives up and retries once. */
const PUBLISH_TIMEOUT_MS = 3_000

interface SubscriptionLike {
  subscribe(observer: {
    next: (msg: { data?: { onHazard?: unknown } }) => void
    error: (err: unknown) => void
  }): { unsubscribe(): void }
}

const withTimeout = <T>(p: Promise<T>, ms: number) =>
  Promise.race([
    p,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms)),
  ])

/**
 * The hazard bus on AWS: reportHazard goes to AppSync, which runs the
 * report-hazard Lambda, and onHazard delivers hazards in the phone's geohash
 * cells. Phones sign in as anonymous Cognito identity-pool guests.
 */
export function createAppSyncHazardBus(): HazardBus {
  const client = generateClient()

  const send = (hazard: Hazard) =>
    client.graphql({
      query: REPORT_HAZARD,
      variables: {
        id: hazard.id,
        reporterId: hazard.reporterId,
        lat: hazard.lat,
        lon: hazard.lon,
        headingDeg: hazard.headingDeg,
        speedBeforeKmh: hazard.speedBeforeKmh,
        speedAfterKmh: hazard.speedAfterKmh,
        fogBand: hazard.fogBand,
        trail: JSON.stringify(hazard.trail),
        createdAtMs: hazard.createdAtMs,
      },
      authMode: 'identityPool',
    }) as Promise<unknown>

  return {
    async publish(hazard) {
      try {
        await withTimeout(send(hazard), PUBLISH_TIMEOUT_MS)
      } catch {
        // Retry once. The hazard id makes this safe: the server never stores it twice.
        await withTimeout(send(hazard), PUBLISH_TIMEOUT_MS).catch((err: unknown) =>
          console.warn('reportHazard failed', err),
        )
      }
    },

    subscribe(cells, onHazard) {
      // generateClient's graphql() returns a union of promise and observable;
      // for a subscription document it is always the observable.
      const stream = client.graphql({
        query: ON_HAZARD,
        variables: { geohashes: cells },
        authMode: 'identityPool',
      }) as unknown as SubscriptionLike
      const sub = stream.subscribe({
        next: ({ data }) => {
          const raw = data?.onHazard as (Record<string, unknown> & { trail?: unknown }) | undefined
          if (!raw) return
          const trail = typeof raw.trail === 'string' ? safeJson(raw.trail) : raw.trail
          const hazard = parseHazard({ ...raw, trail })
          if (hazard) onHazard(hazard)
        },
        error: (err) => console.warn('onHazard subscription error', err),
      })
      return () => sub.unsubscribe()
    },
  }
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}
