import { SeatStatus, type SeatMap } from '@/services/types'
import { seatIndex } from '@/venue/layout'
import type { SeatRef, Sector } from '@/venue/types'

/**
 * Siguiente asiento que añadir al subir la cantidad: el libre más cercano a los ya
 * elegidos en este sector o, si no hay ninguno, el mejor centrado de las primeras filas
 * que tenga compañía libre al lado.
 */
export function suggestSeat(sector: Sector, map: SeatMap, picked: SeatRef[]): { row: number; seat: number } | null {
  const mine = picked.filter((p) => p.sectorId === sector.id)
  const taken = new Set(mine.map((p) => seatIndex(sector, p.row, p.seat)))
  const free = (row: number, seat: number) => {
    if (seat < 0 || seat >= sector.seatsPerRow[row]) return false
    const i = seatIndex(sector, row, seat)
    return map.statuses[i] === SeatStatus.Available && !taken.has(i)
  }
  let best: { row: number; seat: number } | null = null
  let bestCost = Infinity
  for (let row = 0; row < sector.rows; row++) {
    const n = sector.seatsPerRow[row]
    for (let seat = 0; seat < n; seat++) {
      if (!free(row, seat)) continue
      let cost: number
      if (mine.length) {
        cost = Math.min(...mine.map((p) => Math.abs(p.seat - seat) + Math.abs(p.row - row) * 6))
      } else {
        const lonely = !free(row, seat + 1) && !free(row, seat - 1)
        cost = Math.abs(seat - n / 2) / n + (Math.abs(row - sector.rows * 0.35) / sector.rows) * 1.4 + (lonely ? 1 : 0)
      }
      if (cost < bestCost) {
        bestCost = cost
        best = { row, seat }
      }
    }
  }
  return best
}
