import {
  HoldExpiredError,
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

/**
 * Adaptador para un backend real. Las rutas y formatos son el contrato propuesto en el
 * README; si tu proveedor usa otros, tradúcelos aquí y el resto de la app no cambia.
 */
export class HttpTicketingApi implements TicketingApi {
  constructor(private baseUrl: string) {}

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...init?.headers },
    })
    if (res.status === 409) throw new SeatsUnavailableError((await res.json()).seats)
    if (res.status === 410) throw new HoldExpiredError()
    if (!res.ok) throw new Error(`Error ${res.status} en ${path}`)
    return res.status === 204 ? (undefined as T) : res.json()
  }

  getMatches() {
    return this.request<Match[]>('/matches')
  }

  getInventory(matchId: string) {
    return this.request<SectorInventory[]>(`/matches/${encodeURIComponent(matchId)}/inventory`)
  }

  async getSeatMap(matchId: string, sectorId: string): Promise<SeatMap> {
    const raw = await this.request<{ sectorId: string; statuses: number[]; rowPrices: number[] }>(
      `/matches/${encodeURIComponent(matchId)}/sectors/${encodeURIComponent(sectorId)}/seats`,
    )
    return { ...raw, statuses: Uint8Array.from(raw.statuses) }
  }

  subscribe(matchId: string, listener: (e: InventoryEvent) => void) {
    const source = new EventSource(`${this.baseUrl}/matches/${encodeURIComponent(matchId)}/events`, { withCredentials: true })
    source.onmessage = (m) => listener(JSON.parse(m.data))
    return () => source.close()
  }

  createHold(matchId: string, seats: PricedSeat[]) {
    return this.request<Hold>('/holds', { method: 'POST', body: JSON.stringify({ matchId, seats }) })
  }

  releaseHold(holdId: string) {
    return this.request<void>(`/holds/${encodeURIComponent(holdId)}`, { method: 'DELETE' })
  }

  confirmHold(holdId: string, holder: string) {
    return this.request<Order>(`/holds/${encodeURIComponent(holdId)}/confirm`, { method: 'POST', body: JSON.stringify({ holder }) })
  }
}
