import { SECTORS, getSector, seatIndex } from '@/venue/layout'
import type { Sector } from '@/venue/types'
import { rowPrice } from './pricing'
import {
  HoldExpiredError,
  SeatStatus,
  SeatsUnavailableError,
  type Hold,
  type InventoryEvent,
  type Match,
  type Order,
  type PricedSeat,
  type SeatMap,
  type SectorInventory,
  type TicketingApi,
} from './types'

interface SimulatedMatch extends Match {
  /** Ocupación media de partida, 0..1 */
  demand: number
  priceFactor: number
}

const MATCHES: SimulatedMatch[] = [
  { id: 'rma-rso', home: 'Real Madrid', away: 'Real Sociedad', competition: 'Liga', round: 'Jornada 20', kickoff: '2027-01-16T21:00:00+01:00', demand: 0.58, priceFactor: 0.85 },
  { id: 'rma-bay', home: 'Real Madrid', away: 'Bayern', competition: 'Liga de Campeones', round: 'Eliminatoria, ida', kickoff: '2027-02-17T21:00:00+01:00', demand: 0.8, priceFactor: 1.45 },
  { id: 'rma-fcb', home: 'Real Madrid', away: 'Barcelona', competition: 'Liga', round: 'Jornada 26', kickoff: '2027-03-07T16:15:00+01:00', demand: 0.86, priceFactor: 1.8 },
  { id: 'rma-atm', home: 'Real Madrid', away: 'Atlético', competition: 'Liga', round: 'Jornada 31', kickoff: '2027-04-10T18:30:00+02:00', demand: 0.74, priceFactor: 1.3 },
]

export const HOLD_MINUTES = 10

function hash(text: string) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}

function prng(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const TIER_DEMAND = { baja: 0.08, a1: 0.05, vip: -0.12, a2: 0, a3: -0.05, a4: -0.1 }

/** La gente compra en grupos, así que los asientos se ocupan por tandas y no uno a uno. */
function simulateSector(match: SimulatedMatch, sector: Sector): Uint8Array {
  const rnd = prng(hash(match.id + sector.id))
  const target = Math.min(0.97, Math.max(0.2, match.demand + TIER_DEMAND[sector.tier] + (rnd() - 0.5) * 0.22))
  const seats = new Uint8Array(sector.seatCount)
  let i = 0
  while (i < seats.length) {
    const group = 1 + Math.floor(rnd() * 5)
    const roll = rnd()
    const status = roll < target ? SeatStatus.Occupied : roll < target + 0.035 ? SeatStatus.Reserved : SeatStatus.Available
    seats.fill(status, i, Math.min(seats.length, i + group))
    i += group
  }
  return seats
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * Backend simulado en memoria. Reproduce lo que haría uno real: inventario por partido,
 * precios que suben con la ocupación, compras de otros usuarios y bloqueos que caducan.
 */
export class MockTicketingApi implements TicketingApi {
  private seats = new Map<string, Uint8Array>()
  private holds = new Map<string, Hold>()
  private listeners = new Map<string, Set<(e: InventoryEvent) => void>>()
  private timer: ReturnType<typeof setInterval> | undefined
  private watched: string | undefined

  constructor(private options: { latency?: number; tickMs?: number; now?: () => number } = {}) {}

  private now() {
    return this.options.now?.() ?? Date.now()
  }

  private wait() {
    return delay(this.options.latency ?? 180)
  }

  private match(id: string) {
    const m = MATCHES.find((x) => x.id === id)
    if (!m) throw new Error(`Partido desconocido: ${id}`)
    return m
  }

  private statuses(matchId: string, sectorId: string) {
    const key = `${matchId}|${sectorId}`
    let s = this.seats.get(key)
    if (!s) {
      s = simulateSector(this.match(matchId), getSector(sectorId))
      this.seats.set(key, s)
    }
    return s
  }

  private rowPrices(matchId: string, sector: Sector) {
    const st = this.statuses(matchId, sector.id)
    const occupied = st.reduce((n, v) => n + (v === SeatStatus.Available ? 0 : 1), 0) / st.length
    const factor = this.match(matchId).priceFactor
    return Array.from({ length: sector.rows }, (_, r) => rowPrice(sector, r, factor, occupied))
  }

  private inventory(matchId: string, sector: Sector): SectorInventory {
    const st = this.statuses(matchId, sector.id)
    let available = 0
    let reserved = 0
    for (const v of st) {
      if (v === SeatStatus.Available) available++
      else if (v === SeatStatus.Reserved) reserved++
    }
    return { sectorId: sector.id, available, reserved, total: st.length, fromPrice: Math.min(...this.rowPrices(matchId, sector)) }
  }

  async getMatches(): Promise<Match[]> {
    await this.wait()
    return MATCHES.map(({ demand: _d, priceFactor: _p, ...m }) => m)
  }

  async getInventory(matchId: string) {
    await this.wait()
    return SECTORS.map((s) => this.inventory(matchId, s))
  }

  async getSeatMap(matchId: string, sectorId: string): Promise<SeatMap> {
    await this.wait()
    this.watched = sectorId
    return { sectorId, statuses: this.statuses(matchId, sectorId).slice(), rowPrices: this.rowPrices(matchId, getSector(sectorId)) }
  }

  subscribe(matchId: string, listener: (e: InventoryEvent) => void) {
    const set = this.listeners.get(matchId) ?? new Set()
    set.add(listener)
    this.listeners.set(matchId, set)
    this.timer ??= setInterval(() => this.tick(), this.options.tickMs ?? 3500)
    return () => {
      set.delete(listener)
      if ([...this.listeners.values()].every((s) => s.size === 0)) {
        clearInterval(this.timer)
        this.timer = undefined
      }
    }
  }

  private emit(matchId: string, sectorId: string, changes: InventoryEvent['changes']) {
    if (!changes.length) return
    const sector = getSector(sectorId)
    const event = { sectorId, changes, inventory: this.inventory(matchId, sector), rowPrices: this.rowPrices(matchId, sector) }
    this.listeners.get(matchId)?.forEach((l) => l(event))
  }

  private heldByUser(matchId: string, sectorId: string) {
    const out = new Set<number>()
    for (const h of this.holds.values())
      if (h.matchId === matchId) for (const s of h.seats) if (s.sectorId === sectorId) out.add(seatIndex(getSector(sectorId), s.row, s.seat))
    return out
  }

  /** Actividad de otros compradores: bloquean, compran o sueltan asientos. */
  tick() {
    for (const [matchId, set] of this.listeners) {
      if (!set.size) continue
      const targets = new Set<string>([SECTORS[Math.floor(Math.random() * SECTORS.length)].id, SECTORS[Math.floor(Math.random() * SECTORS.length)].id])
      if (this.watched) targets.add(this.watched)
      for (const sectorId of targets) {
        const st = this.statuses(matchId, sectorId)
        const mine = this.heldByUser(matchId, sectorId)
        const changes = new Map<number, SeatStatus>()
        for (let k = 0; k < 14; k++) {
          const i = Math.floor(Math.random() * st.length)
          if (mine.has(i)) continue
          if (st[i] === SeatStatus.Available && Math.random() < 0.3) changes.set(i, SeatStatus.Reserved)
          else if (st[i] === SeatStatus.Reserved) changes.set(i, Math.random() < 0.65 ? SeatStatus.Occupied : SeatStatus.Available)
        }
        for (const [i, status] of changes) st[i] = status
        this.emit(matchId, sectorId, [...changes].map(([index, status]) => ({ index, status })))
      }
    }
  }

  private setSeats(matchId: string, seats: PricedSeat[], status: SeatStatus) {
    const bySector = new Map<string, InventoryEvent['changes']>()
    for (const s of seats) {
      const index = seatIndex(getSector(s.sectorId), s.row, s.seat)
      this.statuses(matchId, s.sectorId)[index] = status
      bySector.set(s.sectorId, [...(bySector.get(s.sectorId) ?? []), { index, status }])
    }
    bySector.forEach((changes, sectorId) => this.emit(matchId, sectorId, changes))
  }

  async createHold(matchId: string, seats: PricedSeat[]): Promise<Hold> {
    await this.wait()
    const taken = seats.filter((s) => this.statuses(matchId, s.sectorId)[seatIndex(getSector(s.sectorId), s.row, s.seat)] !== SeatStatus.Available)
    if (taken.length) throw new SeatsUnavailableError(taken.map(({ sectorId, row, seat }) => ({ sectorId, row, seat })))
    const hold: Hold = {
      id: crypto.randomUUID?.() ?? String(Math.random()),
      matchId,
      seats,
      total: seats.reduce((n, s) => n + s.price, 0),
      expiresAt: this.now() + HOLD_MINUTES * 60_000,
    }
    this.holds.set(hold.id, hold)
    this.setSeats(matchId, seats, SeatStatus.Reserved)
    return hold
  }

  async releaseHold(holdId: string) {
    const hold = this.holds.get(holdId)
    if (!hold) return
    this.holds.delete(holdId)
    this.setSeats(hold.matchId, hold.seats, SeatStatus.Available)
  }

  async confirmHold(holdId: string, holder: string): Promise<Order> {
    await this.wait()
    const hold = this.holds.get(holdId)
    if (!hold || hold.expiresAt <= this.now()) {
      if (hold) await this.releaseHold(holdId)
      throw new HoldExpiredError()
    }
    this.holds.delete(holdId)
    this.setSeats(hold.matchId, hold.seats, SeatStatus.Occupied)
    const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
    const locator = Array.from({ length: 6 }, () => abc[Math.floor(Math.random() * abc.length)]).join('')
    return { locator, matchId: hold.matchId, seats: hold.seats, total: hold.total, holder }
  }
}
