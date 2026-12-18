import { ConditionalCheckFailedException, DynamoDBClient } from '@aws-sdk/client-dynamodb'
import {
  DynamoDBDocumentClient,
  PutCommand,
  QueryCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb'
import type { Schema } from '../../data/resource'
// The phone and the server share one copy of the rules and thresholds (design doc 15.1).
import {
  GEOHASH_PRECISION,
  HAZARD_MAX_CLOCK_SKEW_MS,
  HAZARD_MERGE_WINDOW_MS,
  HAZARD_TTL_MS,
} from '../../../web/src/core/constants'
import { encodeGeohash } from '../../../web/src/core/geo'
import { findMergeTarget, parseHazard } from '../../../web/src/core/hazard'
import type { Hazard } from '../../../web/src/core/types'

type HazardResult = Schema['Hazard']['type']

const TABLE = process.env.HAZARDS_TABLE
const db = DynamoDBDocumentClient.from(new DynamoDBClient({}))

/** Epoch ms is 13 digits until the year 2286; padding keeps string sort keys in time order. */
const sortKey = (h: Hazard) => `${String(Math.round(h.createdAtMs)).padStart(13, '0')}#${h.id}`

interface StoredHazard extends Hazard {
  geohash5: string
  sk: string
  expiresAt: number
}

const toResult = (h: Hazard, geohash5: string): HazardResult => ({
  ...h,
  geohash5,
  trail: JSON.stringify(h.trail),
})

/**
 * Handles reportHazard (UC2 Pile-up Shield, design doc 6.2 step 3).
 * Validates the report with the same rules the phones use, merges it with a
 * matching recent hazard, and otherwise stores it with a 10-minute TTL. The
 * returned hazard is what AppSync pushes to onHazard subscribers.
 */
export const handler: Schema['reportHazard']['functionHandler'] = async (event) => {
  if (!TABLE) throw new Error('HAZARDS_TABLE is not set')
  const args = event.arguments
  const nowMs = Date.now()

  let trail: unknown
  try {
    trail = typeof args.trail === 'string' ? JSON.parse(args.trail) : args.trail
  } catch {
    throw new Error('Invalid hazard: trail is not JSON')
  }
  const hazard = parseHazard({ ...args, trail, reports: 1 })
  if (!hazard) throw new Error('Invalid hazard')
  // A phone with a badly wrong clock would break expiry and merging; reject it.
  if (Math.abs(hazard.createdAtMs - nowMs) > HAZARD_MAX_CLOCK_SKEW_MS) {
    throw new Error('Invalid hazard: clock skew too large')
  }

  const geohash5 = encodeGeohash(hazard, GEOHASH_PRECISION)
  const recent = await db.send(
    new QueryCommand({
      TableName: TABLE,
      KeyConditionExpression: 'geohash5 = :cell AND sk >= :from',
      ExpressionAttributeValues: {
        ':cell': geohash5,
        ':from': String(
          Math.round(nowMs - HAZARD_MERGE_WINDOW_MS - HAZARD_MAX_CLOCK_SKEW_MS),
        ).padStart(13, '0'),
      },
    }),
  )
  const stored = (recent.Items ?? []) as StoredHazard[]
  const target = findMergeTarget(stored, hazard)

  if (target?.id === hazard.id) {
    // A retry of a report already stored: return it unchanged, never alert twice.
    return toResult(target, geohash5)
  }
  if (target) {
    const updated = await db.send(
      new UpdateCommand({
        TableName: TABLE,
        Key: { geohash5, sk: (target as StoredHazard).sk },
        UpdateExpression: 'ADD reports :one',
        ExpressionAttributeValues: { ':one': 1 },
        ReturnValues: 'ALL_NEW',
      }),
    )
    return toResult(updated.Attributes as StoredHazard, geohash5)
  }

  const item: StoredHazard = {
    ...hazard,
    geohash5,
    sk: sortKey(hazard),
    expiresAt: Math.floor((nowMs + HAZARD_TTL_MS) / 1000),
  }
  try {
    await db.send(
      new PutCommand({
        TableName: TABLE,
        Item: item,
        // Idempotent: a concurrent retry of the same report cannot create a second item.
        ConditionExpression: 'attribute_not_exists(sk)',
      }),
    )
  } catch (err) {
    if (!(err instanceof ConditionalCheckFailedException)) throw err
  }
  console.log(
    JSON.stringify({ event: 'hazard_stored', geohash5, id: hazard.id, fogBand: hazard.fogBand }),
  )
  return toResult(hazard, geohash5)
}
