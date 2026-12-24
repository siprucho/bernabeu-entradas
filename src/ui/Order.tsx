import { AnimatePresence, motion } from 'framer-motion'
import { formatPrice, plural } from '@/lib/format'
import { MAX_SEATS, useBooking } from '@/store/useBooking'
import { useScene } from '@/store/useScene'
import { getSector, seatKey } from '@/venue/layout'
import { Close, Eye, Minus, Plus } from './icons'

export function SeatList() {
  const selection = useBooking((s) => s.selection)
  const webgl = useScene((s) => s.webgl)
  const { toggleSeat, previewFrom } = useBooking.getState()
  return (
    <ul className="flex flex-col">
      <AnimatePresence initial={false}>
        {selection.map((s) => (
          <motion.li key={seatKey(s)} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden">
            <div className="flex items-center gap-3 border-b border-white/10 py-2">
              <span className="h-8 w-1.5 flex-none rounded-full bg-oro" />
              <span className="cifras min-w-0 flex-1 leading-tight">
                <span className="block font-semibold">
                  Fila {s.row + 1}, asiento {s.seat + 1}
                </span>
                <span className="text-[13px] text-plata">Sector {getSector(s.sectorId).code}</span>
              </span>
              <span className="cifras font-bold">{formatPrice(s.price)}</span>
              <span className="-mr-2 flex">
                {webgl && <button type="button" className="btn-icono" title="Ver el campo desde este asiento" aria-label={`Ver el campo desde la fila ${s.row + 1}, asiento ${s.seat + 1}`} onClick={() => previewFrom(s)}>
                  <Eye />
                </button>}
                <button type="button" className="btn-icono" title="Quitar" aria-label={`Quitar fila ${s.row + 1}, asiento ${s.seat + 1}`} onClick={() => toggleSeat(s)}>
                  <Close />
                </button>
              </span>
            </div>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  )
}

export function Quantity() {
  const n = useBooking((s) => s.selection.length)
  const ready = useBooking((s) => s.seatMap !== null)
  const { addSeat, removeLastSeat } = useBooking.getState()
  return (
    <div className="flex items-center justify-between">
      <span className="font-semibold">Entradas</span>
      <div className="flex items-center rounded-full border border-white/25">
        <button type="button" className="btn-icono" aria-label="Quitar una entrada" disabled={n === 0} onClick={removeLastSeat}>
          <Minus />
        </button>
        <output className="cifras w-7 text-center text-[17px] font-bold">{n}</output>
        <button type="button" className="btn-icono" aria-label="Añadir una entrada contigua" disabled={!ready || n >= MAX_SEATS} onClick={addSeat}>
          <Plus />
        </button>
      </div>
    </div>
  )
}

export function CheckoutBar() {
  const selection = useBooking((s) => s.selection)
  const checkout = useBooking((s) => s.checkout)
  const startCheckout = useBooking((s) => s.startCheckout)
  const total = selection.reduce((n, s) => n + s.price, 0)
  return (
    <div className="flex items-center gap-4">
      <div className="cifras flex-none leading-tight">
        <span className="block text-[13px] text-plata">{selection.length ? plural(selection.length, 'entrada', 'entradas') : 'Total'}</span>
        <motion.span key={total} initial={{ y: -5, opacity: 0.4 }} animate={{ y: 0, opacity: 1 }} className={`rotulo block text-[24px] ${total ? 'text-oro' : 'text-plata-2'}`}>
          {formatPrice(total)}
        </motion.span>
      </div>
      <button type="button" className="btn-primario flex-1" disabled={!selection.length || checkout !== 'closed'} onClick={() => void startCheckout()}>
        {checkout === 'holding' ? 'Bloqueando asientos…' : selection.length ? 'Continuar con la reserva' : 'Elige un asiento'}
      </button>
    </div>
  )
}
