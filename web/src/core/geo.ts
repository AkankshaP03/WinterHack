import type { LatLon } from './types'

const EARTH_RADIUS_M = 6_371_000
const toRad = (deg: number) => (deg * Math.PI) / 180
const toDeg = (rad: number) => (rad * 180) / Math.PI

/** Great-circle distance in metres. */
export function distanceM(a: LatLon, b: LatLon): number {
  const dLat = toRad(b.lat - a.lat)
  const dLon = toRad(b.lon - a.lon)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** Initial bearing from a to b, degrees clockwise from north, 0 to 360. */
export function bearingDeg(a: LatLon, b: LatLon): number {
  const y = Math.sin(toRad(b.lon - a.lon)) * Math.cos(toRad(b.lat))
  const x =
    Math.cos(toRad(a.lat)) * Math.sin(toRad(b.lat)) -
    Math.sin(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.cos(toRad(b.lon - a.lon))
  return (toDeg(Math.atan2(y, x)) + 360) % 360
}

/** Smallest absolute difference between two headings, 0 to 180 degrees. */
export function headingDiffDeg(a: number, b: number): number {
  const d = Math.abs(((a - b) % 360) + 360) % 360
  return d > 180 ? 360 - d : d
}

/** Point reached by moving distanceM from start along bearingDeg. */
export function destination(start: LatLon, bearing: number, distance: number): LatLon {
  const d = distance / EARTH_RADIUS_M
  const b = toRad(bearing)
  const lat1 = toRad(start.lat)
  const lon1 = toRad(start.lon)
  const lat2 = Math.asin(Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(b))
  const lon2 =
    lon1 +
    Math.atan2(
      Math.sin(b) * Math.sin(d) * Math.cos(lat1),
      Math.cos(d) - Math.sin(lat1) * Math.sin(lat2),
    )
  return { lat: toDeg(lat2), lon: toDeg(lon2) }
}

/**
 * Projects points to a flat x/y plane in metres around an origin. Accurate to
 * well under a metre over the 1.5 km a trail covers, and much cheaper than
 * spherical maths for the point-to-segment checks.
 */
export function toLocalXY(origin: LatLon, p: LatLon): { x: number; y: number } {
  const x = toRad(p.lon - origin.lon) * EARTH_RADIUS_M * Math.cos(toRad(origin.lat))
  const y = toRad(p.lat - origin.lat) * EARTH_RADIUS_M
  return { x, y }
}

// ---- geohash: used to route hazards to phones in nearby ~5 km cells ----

const BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz'

export function encodeGeohash(p: LatLon, precision: number): string {
  let latMin = -90
  let latMax = 90
  let lonMin = -180
  let lonMax = 180
  let hash = ''
  let bit = 0
  let ch = 0
  let evenBit = true
  while (hash.length < precision) {
    if (evenBit) {
      const mid = (lonMin + lonMax) / 2
      if (p.lon >= mid) {
        ch = (ch << 1) | 1
        lonMin = mid
      } else {
        ch = ch << 1
        lonMax = mid
      }
    } else {
      const mid = (latMin + latMax) / 2
      if (p.lat >= mid) {
        ch = (ch << 1) | 1
        latMin = mid
      } else {
        ch = ch << 1
        latMax = mid
      }
    }
    evenBit = !evenBit
    if (++bit === 5) {
      hash += BASE32[ch]
      bit = 0
      ch = 0
    }
  }
  return hash
}

/** Bounding box of a geohash cell. */
export function decodeGeohashBounds(hash: string): {
  latMin: number
  latMax: number
  lonMin: number
  lonMax: number
} {
  let latMin = -90
  let latMax = 90
  let lonMin = -180
  let lonMax = 180
  let evenBit = true
  for (const c of hash) {
    const idx = BASE32.indexOf(c)
    if (idx < 0) throw new Error(`Invalid geohash character: ${c}`)
    for (let n = 4; n >= 0; n--) {
      const bitOn = (idx >> n) & 1
      if (evenBit) {
        const mid = (lonMin + lonMax) / 2
        if (bitOn) lonMin = mid
        else lonMax = mid
      } else {
        const mid = (latMin + latMax) / 2
        if (bitOn) latMin = mid
        else latMax = mid
      }
      evenBit = !evenBit
    }
  }
  return { latMin, latMax, lonMin, lonMax }
}

/**
 * The cell containing p plus its 8 neighbours. A phone listens to all nine, so
 * a hazard just across a cell border still reaches it. Poles and the
 * antimeridian are not handled; India is far from both.
 */
export function geohashWithNeighbours(p: LatLon, precision: number): string[] {
  const own = encodeGeohash(p, precision)
  const b = decodeGeohashBounds(own)
  const dLat = b.latMax - b.latMin
  const dLon = b.lonMax - b.lonMin
  const centre = { lat: (b.latMin + b.latMax) / 2, lon: (b.lonMin + b.lonMax) / 2 }
  const cells = new Set<string>()
  for (const i of [-1, 0, 1]) {
    for (const j of [-1, 0, 1]) {
      cells.add(
        encodeGeohash({ lat: centre.lat + i * dLat, lon: centre.lon + j * dLon }, precision),
      )
    }
  }
  return [...cells]
}
