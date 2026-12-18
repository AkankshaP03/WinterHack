import { a, defineData, type ClientSchema } from '@aws-amplify/backend'
import { reportHazard } from '../functions/report-hazard/resource'

/**
 * UC2 Pile-up Shield API (design doc 6.2 and 8.1).
 *
 * reportHazard: a phone that braked hard sends its position and trail. A
 * Lambda validates it, merges repeat reports and stores it for 10 minutes.
 * onHazard: every phone listens to its own geohash cell and the 8 around it,
 * and AppSync delivers only hazards in those cells.
 */
const schema = a.schema({
  Hazard: a.customType({
    id: a.id().required(),
    reporterId: a.string().required(),
    geohash5: a.string().required(),
    lat: a.float().required(),
    lon: a.float().required(),
    headingDeg: a.float().required(),
    speedBeforeKmh: a.float().required(),
    speedAfterKmh: a.float().required(),
    fogBand: a.string().required(),
    /** [{lat, lon}, ...] newest first; AWSJSON keeps the nested list simple. */
    trail: a.json().required(),
    createdAtMs: a.float().required(),
    reports: a.integer().required(),
  }),

  reportHazard: a
    .mutation()
    .arguments({
      id: a.id().required(),
      reporterId: a.string().required(),
      lat: a.float().required(),
      lon: a.float().required(),
      headingDeg: a.float().required(),
      speedBeforeKmh: a.float().required(),
      speedAfterKmh: a.float().required(),
      fogBand: a.string().required(),
      trail: a.json().required(),
      createdAtMs: a.float().required(),
    })
    .returns(a.ref('Hazard'))
    .handler(a.handler.function(reportHazard))
    .authorization((allow) => [allow.guest()]),

  onHazard: a
    .subscription()
    .for(a.ref('reportHazard'))
    .arguments({ geohashes: a.string().array().required() })
    .handler(a.handler.custom({ entry: './onHazard.js' }))
    .authorization((allow) => [allow.guest()]),
})

export type Schema = ClientSchema<typeof schema>

export const data = defineData({
  schema,
  // Phones are anonymous guests of the Cognito identity pool; no API keys to leak or expire.
  authorizationModes: { defaultAuthorizationMode: 'identityPool' },
})
