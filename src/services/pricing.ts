import type { Sector, TierId } from '@/venue/types'

const TIER_BASE: Record<TierId, number> = { baja: 145, a1: 125, vip: 390, a2: 95, a3: 72, a4: 52 }

/** Precio de una fila según ubicación, partido y ocupación del sector (0..1). */
export function rowPrice(sector: Sector, row: number, matchFactor: number, occupancy: number): number {
  const lateral = sector.stand === 'este' || sector.stand === 'oeste'
  const stand = lateral ? (sector.stand === 'oeste' ? 1.24 : 1.18) : 0.86
  const mid = (sector.count - 1) / 2
  const offCenter = mid === 0 ? 0 : Math.abs(sector.index - mid) / mid
  const centrality = 1.08 - 0.16 * offCenter
  const rowFactor = 1 + 0.12 * (1 - row / Math.max(1, sector.rows - 1))
  return Math.round(TIER_BASE[sector.tier] * stand * centrality * rowFactor * matchFactor * demandFactor(occupancy))
}

/** De -5 % con el sector medio vacío a +25 % cuando queda casi agotado. */
export function demandFactor(occupancy: number) {
  return Math.min(1.25, Math.max(0.95, 0.95 + (occupancy - 0.5) * 0.6))
}
