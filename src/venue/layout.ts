import { TIERS, TIER_BY_ID, STAND_NAME, tierEnd } from './config'
import { curveAt, distribute, STAND_RANGES } from './curve'
import type { SeatRef, Sector, StandId } from './types'

const AISLE_MARGIN = 0.75
const STAND_ORDER: StandId[] = ['este', 'sur', 'oeste', 'norte']

const rowT = new Map<string, Float64Array[]>()

function buildSectors(): Sector[] {
  const out: Sector[] = []
  for (const tier of TIERS) {
    let n = 0
    for (const stand of STAND_ORDER) {
      const count = stand === 'este' || stand === 'oeste' ? tier.blocks.lateral : tier.blocks.fondo
      const [a, b] = STAND_RANGES[stand]
      for (let index = 0; index < count; index++) {
        const t0 = a + ((b - a) * index) / count
        const t1 = a + ((b - a) * (index + 1)) / count
        const id = `${tier.id}-${stand}-${index + 1}`
        const rows: Float64Array[] = []
        const rowOffsets: number[] = []
        let seatCount = 0
        for (let r = 0; r < tier.rows; r++) {
          const ts = distribute(t0, t1, tier.d0 + (r + 0.5) * tier.rowDepth, tier.seatPitch, AISLE_MARGIN)
          rowOffsets.push(seatCount)
          seatCount += ts.length
          rows.push(Float64Array.from(ts))
        }
        rowT.set(id, rows)
        n++
        out.push({
          id,
          code: `${tier.codePrefix}${String(n).padStart(2, '0')}`,
          stand,
          tier: tier.id,
          index,
          count,
          t0,
          t1,
          rows: tier.rows,
          seatsPerRow: rows.map((r) => r.length),
          rowOffsets,
          seatCount,
        })
      }
    }
  }
  return out
}

export const SECTORS = buildSectors()
export const SECTOR_BY_ID = new Map(SECTORS.map((s) => [s.id, s]))
export const CAPACITY = SECTORS.reduce((sum, s) => sum + s.seatCount, 0)

export function getSector(id: string): Sector {
  const s = SECTOR_BY_ID.get(id)
  if (!s) throw new Error(`Sector desconocido: ${id}`)
  return s
}

export const seatIndex = (s: Sector, row: number, seat: number) => s.rowOffsets[row] + seat

export function seatFromIndex(s: Sector, index: number): { row: number; seat: number } {
  let row = s.rows - 1
  while (row > 0 && s.rowOffsets[row] > index) row--
  return { row, seat: index - s.rowOffsets[row] }
}

export interface SeatPose {
  x: number
  y: number
  z: number
  nx: number
  nz: number
}

export function seatPose(s: Sector, row: number, seat: number): SeatPose {
  const tier = TIER_BY_ID[s.tier]
  const p = curveAt(rowT.get(s.id)![row][seat], tier.d0 + (row + 0.6) * tier.rowDepth)
  return { x: p.x, y: tier.h0 + row * tier.rowRise, z: p.z, nx: p.nx, nz: p.nz }
}

export const seatT = (s: Sector, row: number, seat: number) => rowT.get(s.id)![row][seat]

export function sectorCenter(s: Sector) {
  const tier = TIER_BY_ID[s.tier]
  const end = tierEnd(tier)
  const p = curveAt((s.t0 + s.t1) / 2, (tier.d0 + end.d) / 2)
  return { x: p.x, y: (tier.h0 + end.h) / 2 + 0.6, z: p.z, nx: p.nx, nz: p.nz }
}

/** Distancia en metros desde el asiento al punto más cercano del terreno de juego. */
export function distanceToPitch(ref: SeatRef) {
  const p = seatPose(getSector(ref.sectorId), ref.row, ref.seat)
  const dx = Math.max(0, Math.abs(p.x) - 34)
  const dz = Math.max(0, Math.abs(p.z) - 52.5)
  return Math.round(Math.hypot(dx, dz, p.y + 1.1))
}

export const sectorName = (s: Sector) => `${TIER_BY_ID[s.tier].name}, ${STAND_NAME[s.stand].toLowerCase()}`
export const seatKey = (r: SeatRef) => `${r.sectorId}/${r.row}/${r.seat}`
