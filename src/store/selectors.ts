import type { SectorInventory } from '@/services/types'
import { SECTORS } from '@/venue/layout'
import type { StandId, TierId } from '@/venue/types'

export interface ZoneSummary {
  available: number
  total: number
  fromPrice: number | null
}

/** Totales de todos los sectores que cumplen el filtro. */
export function summarize(inventory: Record<string, SectorInventory>, stand: StandId | null, tier: TierId | null): ZoneSummary {
  let available = 0
  let total = 0
  let fromPrice: number | null = null
  for (const s of SECTORS) {
    if ((stand && s.stand !== stand) || (tier && s.tier !== tier)) continue
    const inv = inventory[s.id]
    if (!inv) continue
    available += inv.available
    total += inv.total
    if (inv.available > 0) fromPrice = fromPrice === null ? inv.fromPrice : Math.min(fromPrice, inv.fromPrice)
  }
  return { available, total, fromPrice }
}
