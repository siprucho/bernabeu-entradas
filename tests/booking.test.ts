import { describe, expect, it } from 'vitest'
import { HOLD_MINUTES, MockTicketingApi } from '@/services/mockApi'
import { rowPrice } from '@/services/pricing'
import { HoldExpiredError, SeatStatus, SeatsUnavailableError, type InventoryEvent } from '@/services/types'
import { suggestSeat } from '@/store/seatPicking'
import { getSector, SECTORS, seatFromIndex } from '@/venue/layout'

const M = 'rma-rso'
const S = 'a1-este-3'

async function freeSeats(api: MockTicketingApi, n: number) {
  const map = await api.getSeatMap(M, S)
  const out = []
  for (let i = 0; i < map.statuses.length && out.length < n; i++)
    if (map.statuses[i] === SeatStatus.Available) {
      const { row, seat } = seatFromIndex(getSector(S), i)
      out.push({ sectorId: S, row, seat, price: map.rowPrices[row] })
    }
  return out
}

describe('inventario simulado', () => {
  it('el resumen del sector coincide con su mapa de asientos', async () => {
    const api = new MockTicketingApi({ latency: 0 })
    const inv = (await api.getInventory(M)).find((i) => i.sectorId === S)!
    const map = await api.getSeatMap(M, S)
    expect(map.statuses.filter((s) => s === SeatStatus.Available).length).toBe(inv.available)
    expect(Math.min(...map.rowPrices)).toBe(inv.fromPrice)
  })

  it('bloquea, impide la doble venta y confirma', async () => {
    const api = new MockTicketingApi({ latency: 0 })
    const seats = await freeSeats(api, 2)
    const hold = await api.createHold(M, seats)
    expect(hold.total).toBe(seats[0].price + seats[1].price)
    await expect(api.createHold(M, [seats[0]])).rejects.toBeInstanceOf(SeatsUnavailableError)
    const order = await api.confirmHold(hold.id, 'Ana')
    expect(order.seats).toEqual(seats)
    await expect(api.createHold(M, [seats[0]])).rejects.toBeInstanceOf(SeatsUnavailableError)
  })

  it('una reserva caducada no se puede confirmar y libera los asientos', async () => {
    let now = 0
    const api = new MockTicketingApi({ latency: 0, now: () => now })
    const seats = await freeSeats(api, 1)
    const hold = await api.createHold(M, seats)
    now = HOLD_MINUTES * 60_000 + 1
    await expect(api.confirmHold(hold.id, 'Ana')).rejects.toBeInstanceOf(HoldExpiredError)
    await expect(api.createHold(M, seats)).resolves.toBeTruthy()
  })

  it('la actividad de terceros no toca asientos bloqueados por el usuario', async () => {
    const api = new MockTicketingApi({ latency: 0, tickMs: 1e9 })
    const seats = await freeSeats(api, 6)
    await api.createHold(M, seats)
    const events: InventoryEvent[] = []
    const off = api.subscribe(M, (e) => events.push(e))
    for (let i = 0; i < 400; i++) api.tick()
    off()
    expect(events.length).toBeGreaterThan(0)
    const map = await api.getSeatMap(M, S)
    const sector = getSector(S)
    for (const s of seats) expect(map.statuses[sector.rowOffsets[s.row] + s.seat]).toBe(SeatStatus.Reserved)
  })
})

describe('precios', () => {
  it('suben con la ocupación y bajan al alejarse del centro', () => {
    const s = SECTORS.find((x) => x.id === 'a2-este-4')!
    const edge = SECTORS.find((x) => x.id === 'a2-este-1')!
    expect(rowPrice(s, 0, 1, 0.95)).toBeGreaterThan(rowPrice(s, 0, 1, 0.5))
    expect(rowPrice(s, 0, 1, 0.5)).toBeGreaterThan(rowPrice(edge, 0, 1, 0.5))
  })
})

describe('sugerencia de asiento', () => {
  it('propone el contiguo cuando está libre y null si el sector está lleno', () => {
    const sector = getSector(S)
    const map = { sectorId: S, statuses: new Uint8Array(sector.seatCount), rowPrices: [] }
    const next = suggestSeat(sector, map, [{ sectorId: S, row: 4, seat: 10 }])!
    expect(next.row).toBe(4)
    expect(Math.abs(next.seat - 10)).toBe(1)
    map.statuses.fill(SeatStatus.Occupied)
    expect(suggestSeat(sector, map, [])).toBeNull()
  })
})
