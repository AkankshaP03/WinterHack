import { extensions, util } from '@aws-appsync/utils'

/** A phone listens to at most its own cell and the 8 around it. */
const MAX_CELLS = 9
/** AppSync caps the values in one `in` filter, so cells are sent in groups of 5. */
const IN_FILTER_MAX = 5

export function request() {
  return { payload: null }
}

/**
 * Server-side filter: AppSync only sends this subscriber hazards whose
 * geohash5 is one of the cells it asked for, so a phone never receives
 * (or pays for) hazards from the other side of the country.
 */
export function response(ctx) {
  const cells = ctx.args.geohashes
  if (!Array.isArray(cells) || cells.length === 0 || cells.length > MAX_CELLS) {
    util.error('geohashes must list 1 to 9 cells', 'BadRequest')
  }
  const groups = []
  for (let i = 0; i < cells.length; i += IN_FILTER_MAX) {
    groups.push({ geohash5: { in: cells.slice(i, i + IN_FILTER_MAX) } })
  }
  extensions.setSubscriptionFilter(util.transform.toSubscriptionFilter({ or: groups }))
  return null
}
