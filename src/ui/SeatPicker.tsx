import { useEffect, useRef } from 'react'
import { formatPrice } from '@/lib/format'
import { SeatStatus } from '@/services/types'
import { useBooking } from '@/store/useBooking'
import { seatIndex } from '@/venue/layout'
import type { Sector } from '@/venue/types'
import { Minus, Plus } from './icons'
import { SEAT_COLORS } from './tokens'

const LABEL = { [SeatStatus.Available]: 'libre', [SeatStatus.Occupied]: 'ocupado', [SeatStatus.Reserved]: 'reservado' }

/** Fila y asiento desde el panel: equivalente completo a hacer clic en las butacas 3D. */
export function SeatPicker({ sector }: { sector: Sector }) {
  const seatMap = useBooking((s) => s.seatMap)
  const row = useBooking((s) => s.row)
  const selection = useBooking((s) => s.selection)
  const { setRow, toggleSeat, hoverSeat } = useBooking.getState()
  const strip = useRef<HTMLDivElement>(null)
  const loaded = seatMap !== null

  // Al cambiar de fila, centra el asiento elegido o el primero libre cerca del medio.
  useEffect(() => {
    const el = strip.current
    if (!el || !seatMap) return
    const mine = useBooking.getState().selection.find((s) => s.sectorId === sector.id && s.row === row)
    const target = mine?.seat ?? Math.floor(sector.seatsPerRow[row] / 2)
    const btn = el.children[target] as HTMLElement | undefined
    if (btn) el.scrollTo({ left: btn.offsetLeft - el.clientWidth / 2 + btn.offsetWidth / 2, behavior: 'smooth' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [row, sector, loaded])

  if (!seatMap)
    return (
      <div className="h-[104px] animate-pulse rounded-xl bg-white/6" role="status">
        <span className="sr-only">Cargando asientos</span>
      </div>
    )

  const free = Array.from({ length: sector.seatsPerRow[row] }, (_, i) => seatMap.statuses[seatIndex(sector, row, i)]).filter((s) => s === SeatStatus.Available).length
  return (
    <div>
      <div className="flex items-center gap-1">
        <button type="button" className="btn-icono -ml-2" aria-label="Fila anterior, más cerca del campo" disabled={row === 0} onClick={() => setRow(row - 1)}>
          <Minus />
        </button>
        <span className="cifras min-w-16 text-center text-[17px] font-bold" aria-live="polite">
          Fila {row + 1}
        </span>
        <button type="button" className="btn-icono" aria-label="Fila siguiente, más arriba" disabled={row === sector.rows - 1} onClick={() => setRow(row + 1)}>
          <Plus />
        </button>
        <span className="cifras ml-auto text-right text-[14px] text-plata">
          {free ? `${free} libres a ` : 'Sin asientos libres'}
          {free > 0 && <strong className="text-white">{formatPrice(seatMap.rowPrices[row])}</strong>}
        </span>
      </div>
      <div ref={strip} className="scroll-fino relative -mx-5 flex gap-1.5 overflow-x-auto px-5 pt-2 pb-3" role="group" aria-label={`Asientos de la fila ${row + 1}`}>
        {Array.from({ length: sector.seatsPerRow[row] }, (_, seat) => {
          const status = seatMap.statuses[seatIndex(sector, row, seat)] as SeatStatus
          const mine = selection.some((s) => s.sectorId === sector.id && s.row === row && s.seat === seat)
          const off = status !== SeatStatus.Available && !mine
          const ref = { sectorId: sector.id, row, seat }
          return (
            <button
              key={seat}
              type="button"
              className="butaca"
              aria-disabled={off}
              aria-pressed={mine}
              aria-label={`Asiento ${seat + 1}, ${mine ? 'elegido' : LABEL[status]}`}
              style={{
                background: mine ? SEAT_COLORS.selected : status === SeatStatus.Available ? SEAT_COLORS.available : status === SeatStatus.Reserved ? SEAT_COLORS.reserved : SEAT_COLORS.occupied,
                color: status === SeatStatus.Occupied && !mine ? '#9fadcb' : status === SeatStatus.Reserved && !mine ? '#fff' : '#0a1433',
              }}
              onClick={() => toggleSeat(ref)}
              onPointerEnter={(e) => e.pointerType === 'mouse' && hoverSeat(ref)}
              onPointerLeave={() => hoverSeat(null)}
            >
              {seat + 1}
            </button>
          )
        })}
      </div>
    </div>
  )
}
