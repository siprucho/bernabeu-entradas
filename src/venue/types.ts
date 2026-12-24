export type StandId = 'este' | 'sur' | 'oeste' | 'norte'
export type TierId = 'baja' | 'a1' | 'vip' | 'a2' | 'a3' | 'a4'

/** Sección transversal de un nivel. `d` = metros hacia fuera desde el borde del campo; `h` = altura. */
export interface TierSpec {
  id: TierId
  name: string
  shortName: string
  d0: number
  h0: number
  rows: number
  rowDepth: number
  rowRise: number
  seatPitch: number
  /** Número de sectores en cada lateral y en cada fondo. */
  blocks: { lateral: number; fondo: number }
  codePrefix: number
}

export interface Sector {
  id: string
  code: string
  stand: StandId
  tier: TierId
  /** Posición dentro del tramo, 0..count-1 */
  index: number
  count: number
  /** Tramo de perímetro que ocupa, en metros de la curva de referencia. */
  t0: number
  t1: number
  rows: number
  seatsPerRow: number[]
  /** Índice del primer asiento de cada fila dentro del sector. */
  rowOffsets: number[]
  seatCount: number
}

export interface SeatRef {
  sectorId: string
  /** Base 0 */
  row: number
  /** Base 0 */
  seat: number
}
