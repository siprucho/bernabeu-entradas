import { motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { formatDate, formatPrice, formatTime } from '@/lib/format'
import { isSimulated } from '@/services'
import type { PricedSeat } from '@/services/types'
import { useBooking } from '@/store/useBooking'
import { getSector, seatKey, sectorName } from '@/venue/layout'

function useCountdown(expiresAt: number | undefined, onEnd: () => void) {
  const [left, setLeft] = useState(0)
  useEffect(() => {
    if (!expiresAt) return
    const tick = () => {
      const ms = expiresAt - Date.now()
      setLeft(Math.max(0, Math.ceil(ms / 1000)))
      if (ms <= 0) {
        clearInterval(id)
        onEnd()
      }
    }
    const id = setInterval(tick, 500)
    tick()
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expiresAt])
  return left
}

function Seats({ seats }: { seats: PricedSeat[] }) {
  return (
    <ul className="cifras divide-y divide-current/12">
      {seats.map((s) => {
        const sector = getSector(s.sectorId)
        return (
          <li key={seatKey(s)} className="flex items-baseline justify-between gap-4 py-2.5">
            <span className="leading-tight">
              <strong className="block">
                Sector {sector.code}, fila {s.row + 1}, asiento {s.seat + 1}
              </strong>
              <span className="text-[13px] opacity-75">{sectorName(sector)}</span>
            </span>
            <span className="font-bold">{formatPrice(s.price)}</span>
          </li>
        )
      })}
    </ul>
  )
}

export function Checkout() {
  const checkout = useBooking((s) => s.checkout)
  const hold = useBooking((s) => s.hold)
  const order = useBooking((s) => s.order)
  const match = useBooking((s) => s.matches.find((m) => m.id === s.matchId))
  const { cancelCheckout, confirm, finish, expireHold } = useBooking.getState()
  const dialog = useRef<HTMLDialogElement>(null)
  const [holder, setHolder] = useState('')
  const left = useCountdown(checkout === 'details' ? hold?.expiresAt : undefined, expireHold)
  const open = checkout === 'details' || checkout === 'confirming' || checkout === 'done'

  useEffect(() => {
    const d = dialog.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  if (!match) return null
  const close = () => (checkout === 'done' ? finish() : checkout === 'details' ? void cancelCheckout() : undefined)

  return (
    <dialog
      ref={dialog}
      aria-labelledby="titulo-reserva"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      className="scroll-fino m-auto max-h-[calc(100dvh-2rem)] w-[min(520px,calc(100vw-2rem))] overflow-y-auto rounded-2xl bg-transparent text-white"
    >
      {hold && (checkout === 'details' || checkout === 'confirming') && (
        <form
          className="bg-marino p-6 sm:p-8"
          onSubmit={(e) => {
            e.preventDefault()
            void confirm(holder.trim())
          }}
        >
          <div className="flex items-start justify-between gap-4">
            <h2 id="titulo-reserva" className="rotulo text-[28px]">
              Tu reserva
            </h2>
            <p className="cifras text-right text-[13px] leading-tight text-plata">
              Asientos bloqueados
              <strong className={`block text-[20px] ${left < 60 ? 'text-oro' : 'text-white'}`}>
                {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
              </strong>
            </p>
          </div>
          <p className="mt-3 text-plata">
            {match.home} – {match.away}
            <br />
            {formatDate(match.kickoff)}, {formatTime(match.kickoff)}
          </p>
          <div className="my-4 border-y border-white/12">
            <Seats seats={hold.seats} />
          </div>
          <div className="flex items-baseline justify-between">
            <span className="font-semibold">Total</span>
            <span className="rotulo cifras text-[28px] text-oro">{formatPrice(hold.total)}</span>
          </div>
          <label className="mt-6 block">
            <span className="font-semibold">Nombre del titular</span>
            <input
              required
              value={holder}
              onChange={(e) => setHolder(e.target.value)}
              autoComplete="name"
              maxLength={60}
              className="mt-2 h-12 w-full rounded-lg border border-white/30 bg-noche px-4 text-[16px]"
            />
          </label>
          {isSimulated && <p className="mt-3 text-[13.5px] text-plata">Es una simulación: no se cobra nada y el nombre no sale de este navegador. Aquí iría la pasarela de pago.</p>}
          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row">
            <button type="button" className="btn-secundario" onClick={() => void cancelCheckout()} disabled={checkout === 'confirming'}>
              Cambiar asientos
            </button>
            <button type="submit" className="btn-primario flex-1" disabled={checkout === 'confirming'}>
              {checkout === 'confirming' ? 'Confirmando…' : 'Confirmar reserva'}
            </button>
          </div>
        </form>
      )}
      {order && checkout === 'done' && (
        <motion.div initial={{ rotateX: -18, y: 26, opacity: 0 }} animate={{ rotateX: 0, y: 0, opacity: 1 }} transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }} style={{ transformPerspective: 900 }}>
          <div className="bg-white p-6 text-noche sm:p-8">
            <h2 id="titulo-reserva" className="rotulo text-[30px]">
              Reserva confirmada
            </h2>
            <p className="mt-4 text-[17px] font-semibold">
              {match.home} – {match.away}
            </p>
            <p className="opacity-75">
              {formatDate(match.kickoff)}, {formatTime(match.kickoff)}. Santiago Bernabéu
            </p>
            <div className="mt-3 border-t border-noche/15">
              <Seats seats={order.seats} />
            </div>
          </div>
          <div className="relative flex items-end justify-between gap-4 border-t-2 border-dashed border-noche/30 bg-white p-6 text-noche sm:px-8">
            <span className="absolute -top-3 -left-3 size-6 rounded-full bg-[#080f26]" />
            <span className="absolute -top-3 -right-3 size-6 rounded-full bg-[#080f26]" />
            <div className="leading-tight">
              <span className="text-[13px] opacity-75">Titular</span>
              <strong className="block">{order.holder}</strong>
              <span className="mt-3 block text-[13px] opacity-75">Localizador</span>
              <strong className="rotulo cifras block text-[24px]">{order.locator}</strong>
            </div>
            <div className="text-right leading-tight">
              <span className="text-[13px] opacity-75">Total</span>
              <strong className="rotulo cifras block text-[24px]">{formatPrice(order.total)}</strong>
            </div>
          </div>
          <div className="bg-marino p-5 sm:px-8">
            {isSimulated && <p className="mb-4 text-[13.5px] text-plata">Entrada de demostración, sin validez para acceder al estadio.</p>}
            <button type="button" className="btn-primario w-full" onClick={finish}>
              Volver al estadio
            </button>
          </div>
        </motion.div>
      )}
    </dialog>
  )
}
