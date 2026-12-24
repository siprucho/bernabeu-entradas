import type { SeatRef } from '@/venue/types'

export interface Match {
  id: string
  home: string
  away: string
  competition: string
  round: string
  /** ISO 8601 con zona horaria */
  kickoff: string
}

export const SeatStatus = { Available: 0, Occupied: 1, Reserved: 2 } as const
export type SeatStatus = (typeof SeatStatus)[keyof typeof SeatStatus]

export interface SectorInventory {
  sectorId: string
  available: number
  reserved: number
  total: number
  /** Precio más bajo del sector ahora mismo, en euros. */
  fromPrice: number
}

export interface SeatMap {
  sectorId: string
  /** Un estado por asiento, en el orden de seatIndex(). */
  statuses: Uint8Array
  /** Precio vigente de cada fila, en euros. */
  rowPrices: number[]
}

export interface InventoryEvent {
  sectorId: string
  changes: { index: number; status: SeatStatus }[]
  inventory: SectorInventory
  rowPrices: number[]
}

export interface PricedSeat extends SeatRef {
  price: number
}

export interface Hold {
  id: string
  matchId: string
  seats: PricedSeat[]
  total: number
  /** Epoch en ms */
  expiresAt: number
}

export interface Order {
  locator: string
  matchId: string
  seats: PricedSeat[]
  total: number
  holder: string
}

/** Lo que cualquier backend de venta tiene que ofrecer a la interfaz. */
export interface TicketingApi {
  getMatches(): Promise<Match[]>
  getInventory(matchId: string): Promise<SectorInventory[]>
  getSeatMap(matchId: string, sectorId: string): Promise<SeatMap>
  /** Cambios en vivo. Devuelve la función para darse de baja. */
  subscribe(matchId: string, listener: (event: InventoryEvent) => void): () => void
  /** Bloquea los asientos durante unos minutos. Lanza SeatsUnavailableError si alguno ya no está libre. */
  createHold(matchId: string, seats: PricedSeat[]): Promise<Hold>
  releaseHold(holdId: string): Promise<void>
  confirmHold(holdId: string, holder: string): Promise<Order>
}

export class SeatsUnavailableError extends Error {
  constructor(public readonly seats: SeatRef[]) {
    super('Asientos no disponibles')
    this.name = 'SeatsUnavailableError'
  }
}

export class HoldExpiredError extends Error {
  constructor() {
    super('La reserva ha caducado')
    this.name = 'HoldExpiredError'
  }
}
