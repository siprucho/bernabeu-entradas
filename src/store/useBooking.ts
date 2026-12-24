import { create } from 'zustand'
import { ticketing } from '@/services'
import { HoldExpiredError, SeatStatus, SeatsUnavailableError, type Hold, type InventoryEvent, type Match, type Order, type PricedSeat, type SeatMap, type SectorInventory } from '@/services/types'
import { getSector, seatIndex, seatKey } from '@/venue/layout'
import type { SeatRef, StandId, TierId } from '@/venue/types'
import { suggestSeat } from './seatPicking'

export type View = 'exterior' | 'stands' | 'sector' | 'seat'
export const MAX_SEATS = 6

interface BookingState {
  matches: Match[]
  matchId: string | null
  inventory: Record<string, SectorInventory>
  loadError: string | null

  view: View
  stand: StandId | null
  tier: TierId | null
  hoveredSector: string | null
  sectorId: string | null
  seatMap: SeatMap | null
  row: number
  hoveredSeat: SeatRef | null
  previewSeat: SeatRef | null

  selection: PricedSeat[]
  checkout: 'closed' | 'holding' | 'details' | 'confirming' | 'done'
  hold: Hold | null
  order: Order | null
  notice: { id: number; text: string } | null

  init(): Promise<void>
  selectMatch(id: string): Promise<void>
  setView(view: 'exterior' | 'stands'): void
  setZone(zone: { stand?: StandId | null; tier?: TierId | null }): void
  hoverSector(id: string | null): void
  openSector(id: string): Promise<void>
  setRow(row: number): void
  hoverSeat(ref: SeatRef | null): void
  toggleSeat(ref: SeatRef): void
  addSeat(): void
  removeLastSeat(): void
  previewFrom(ref: SeatRef): void
  leaveSeat(): void
  startCheckout(): Promise<void>
  cancelCheckout(): Promise<void>
  confirm(holder: string): Promise<void>
  finish(): void
  expireHold(): void
  notify(text: string): void
}

let unsubscribe: (() => void) | undefined
/** Descarta respuestas que llegan tarde, cuando el usuario ya está en otro sitio. */
let matchRequest = 0
let sectorRequest = 0
let noticeId = 0

const same = (a: SeatRef, b: SeatRef) => a.sectorId === b.sectorId && a.row === b.row && a.seat === b.seat

export const useBooking = create<BookingState>((set, get) => {
  const applyEvent = (e: InventoryEvent) => {
    const { inventory, seatMap, selection, checkout } = get()
    const patch: Partial<BookingState> = { inventory: { ...inventory, [e.sectorId]: e.inventory } }
    if (seatMap?.sectorId === e.sectorId) {
      const statuses = seatMap.statuses.slice()
      for (const c of e.changes) statuses[c.index] = c.status
      patch.seatMap = { sectorId: e.sectorId, statuses, rowPrices: e.rowPrices }
    }
    // Si otro comprador se adelanta mientras elegimos, el asiento sale de la selección y se avisa.
    if (checkout === 'closed') {
      const sector = getSector(e.sectorId)
      const gone = new Set(e.changes.filter((c) => c.status !== SeatStatus.Available).map((c) => c.index))
      const lost = selection.filter((s) => s.sectorId === e.sectorId && gone.has(seatIndex(sector, s.row, s.seat)))
      if (lost.length) {
        patch.selection = selection.filter((s) => !lost.includes(s))
        get().notify(`Otra persona acaba de reservar la fila ${lost[0].row + 1}, asiento ${lost[0].seat + 1}. Elige otro asiento libre.`)
      }
    }
    set(patch)
  }

  return {
    matches: [],
    matchId: null,
    inventory: {},
    loadError: null,
    view: 'exterior',
    stand: null,
    tier: null,
    hoveredSector: null,
    sectorId: null,
    seatMap: null,
    row: 0,
    hoveredSeat: null,
    previewSeat: null,
    selection: [],
    checkout: 'closed',
    hold: null,
    order: null,
    notice: null,

    async init() {
      try {
        set({ loadError: null })
        const matches = await ticketing.getMatches()
        set({ matches })
        if (matches[0]) await get().selectMatch(matches[0].id)
      } catch {
        set({ loadError: 'No se han podido cargar los partidos. Comprueba la conexión y vuelve a intentarlo.' })
      }
    },

    async selectMatch(id) {
      if (id === get().matchId) return
      const req = ++matchRequest
      sectorRequest++
      unsubscribe?.()
      set({ matchId: id, inventory: {}, selection: [], sectorId: null, seatMap: null, previewSeat: null, hoveredSeat: null, view: get().view === 'exterior' ? 'exterior' : 'stands' })
      try {
        const list = await ticketing.getInventory(id)
        if (req !== matchRequest) return
        set({ inventory: Object.fromEntries(list.map((i) => [i.sectorId, i])), loadError: null })
        unsubscribe = ticketing.subscribe(id, applyEvent)
      } catch {
        if (req === matchRequest) set({ matchId: null, loadError: 'No se ha podido cargar la disponibilidad. Vuelve a intentarlo.' })
      }
    },

    setView(view) {
      sectorRequest++
      set({ view, sectorId: null, seatMap: null, previewSeat: null, hoveredSeat: null, hoveredSector: null, ...(view === 'exterior' ? { stand: null, tier: null } : {}) })
    },

    setZone(zone) {
      sectorRequest++
      set({ ...zone, view: 'stands', sectorId: null, seatMap: null, previewSeat: null, hoveredSeat: null, hoveredSector: null })
    },

    hoverSector(id) {
      if (id !== get().hoveredSector) set({ hoveredSector: id })
    },

    async openSector(id) {
      const matchId = get().matchId
      if (!matchId) return
      const req = ++sectorRequest
      set({ view: 'sector', sectorId: id, seatMap: null, previewSeat: null, hoveredSector: null, hoveredSeat: null, row: 0 })
      try {
        const seatMap = await ticketing.getSeatMap(matchId, id)
        if (req !== sectorRequest) return
        set({ seatMap, row: suggestSeat(getSector(id), seatMap, get().selection)?.row ?? 0 })
      } catch {
        if (req !== sectorRequest) return
        get().notify('No se han podido cargar los asientos de este sector. Vuelve a abrirlo.')
        get().setView('stands')
      }
    },

    setRow: (row) => set({ row }),

    hoverSeat(ref) {
      const prev = get().hoveredSeat
      if (prev === ref || (prev && ref && same(prev, ref))) return
      set({ hoveredSeat: ref })
    },

    toggleSeat(ref) {
      const { selection, seatMap, sectorId } = get()
      if (selection.some((s) => same(s, ref))) return set({ selection: selection.filter((s) => !same(s, ref)) })
      if (!seatMap || ref.sectorId !== sectorId) return
      const status = seatMap.statuses[seatIndex(getSector(ref.sectorId), ref.row, ref.seat)]
      if (status !== SeatStatus.Available) return get().notify(status === SeatStatus.Reserved ? 'Ese asiento está reservado. Puede volver a quedar libre en unos minutos.' : 'Ese asiento ya está ocupado.')
      if (selection.length >= MAX_SEATS) return get().notify(`Puedes comprar ${MAX_SEATS} entradas como máximo. Quita una para elegir este asiento.`)
      // El precio queda fijado al elegir: las subidas posteriores no afectan a lo ya seleccionado.
      set({ selection: [...selection, { ...ref, price: seatMap.rowPrices[ref.row] }], row: ref.row })
    },

    addSeat() {
      const { sectorId, seatMap, selection } = get()
      if (!sectorId || !seatMap) return
      const next = suggestSeat(getSector(sectorId), seatMap, selection)
      if (!next) return get().notify('No quedan asientos libres en este sector. Prueba con el de al lado.')
      get().toggleSeat({ sectorId, ...next })
    },

    removeLastSeat: () => set({ selection: get().selection.slice(0, -1) }),

    previewFrom: (ref) => set({ view: 'seat', previewSeat: ref, hoveredSeat: null }),
    leaveSeat: () => set({ view: get().sectorId ? 'sector' : 'stands', previewSeat: null }),

    async startCheckout() {
      const { matchId, selection, checkout } = get()
      if (!matchId || !selection.length || checkout !== 'closed') return
      set({ checkout: 'holding' })
      try {
        const hold = await ticketing.createHold(matchId, selection)
        set({ hold, checkout: 'details' })
      } catch (err) {
        set({ checkout: 'closed' })
        if (err instanceof SeatsUnavailableError) {
          const lost = new Set(err.seats.map(seatKey))
          set({ selection: selection.filter((s) => !lost.has(seatKey(s))) })
          get().notify('Alguno de tus asientos ya no está libre y lo hemos quitado. Revisa la selección.')
        } else get().notify('No se ha podido hacer la reserva. Vuelve a intentarlo.')
      }
    },

    async cancelCheckout() {
      const { hold } = get()
      set({ checkout: 'closed', hold: null })
      if (hold) await ticketing.releaseHold(hold.id).catch(() => undefined)
    },

    async confirm(holder) {
      const { hold, checkout } = get()
      if (!hold || checkout !== 'details') return
      set({ checkout: 'confirming' })
      try {
        const order = await ticketing.confirmHold(hold.id, holder)
        set({ order, hold: null, selection: [], checkout: 'done' })
      } catch (err) {
        if (err instanceof HoldExpiredError) get().expireHold()
        else {
          set({ checkout: 'details' })
          get().notify('No se ha podido confirmar. Tus asientos siguen bloqueados: vuelve a intentarlo.')
        }
      }
    },

    finish() {
      set({ checkout: 'closed', order: null })
      get().setView('stands')
    },

    expireHold() {
      void get().cancelCheckout()
      get().notify('Se ha agotado el tiempo de la reserva y los asientos vuelven a estar libres.')
    },

    notify: (text) => set({ notice: { id: ++noticeId, text } }),
  }
})
