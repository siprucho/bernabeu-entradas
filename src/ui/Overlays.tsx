import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef } from 'react'
import { formatDate, formatPrice, formatShortDate, formatTime } from '@/lib/format'
import { isSimulated } from '@/services'
import { SeatStatus } from '@/services/types'
import { useBooking } from '@/store/useBooking'
import { useScene } from '@/store/useScene'
import { distanceToPitch, getSector, seatIndex, sectorName } from '@/venue/layout'
import { Minus, Moon, Plus, Recenter, RoofClosed, RoofOpen, Sun } from './icons'
import { CheckoutBar } from './Order'

export function Header() {
  const view = useBooking((s) => s.view)
  const match = useBooking((s) => s.matches.find((m) => m.id === s.matchId))
  const setView = useBooking((s) => s.setView)
  return (
    <header className="absolute inset-x-0 top-0 flex h-[72px] items-center justify-between gap-4 bg-linear-to-b from-noche/90 to-transparent px-4 lg:px-6">
      <button type="button" onClick={() => setView('exterior')} className="rotulo pointer-events-auto text-left text-[17px]" aria-label="Entradas Bernabéu, vista general">
        Entradas
        <br />
        Bernabéu
      </button>
      {match && view !== 'exterior' && (
        <div className="cifras min-w-0 text-right leading-tight">
          <p className="truncate font-semibold">
            {match.home} – {match.away}
          </p>
          <p className="text-[13px] text-plata">
            {formatShortDate(match.kickoff)}, {formatTime(match.kickoff)}
            <button type="button" className="pointer-events-auto ml-2 font-semibold text-white underline decoration-oro underline-offset-4" onClick={() => setView('exterior')}>
              Cambiar partido
            </button>
          </p>
        </div>
      )}
      {view === 'exterior' && isSimulated && <p className="max-w-60 text-right text-[13px] leading-tight">Demostración no oficial con partidos y precios simulados</p>}
    </header>
  )
}

export function MatchIntro() {
  const matches = useBooking((s) => s.matches)
  const matchId = useBooking((s) => s.matchId)
  const { selectMatch, setView } = useBooking.getState()
  const match = matches.find((m) => m.id === matchId)
  if (!match) return null
  return (
    <motion.section
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
      className="absolute inset-x-0 bottom-0 flex flex-col gap-5 bg-linear-to-t from-noche via-noche/75 to-transparent px-4 pt-24 pb-[max(1.25rem,env(safe-area-inset-bottom))] lg:flex-row lg:items-end lg:justify-between lg:gap-10 lg:px-6 lg:pb-6"
    >
      <div>
        <h1 className="rotulo text-[clamp(2.1rem,5.2vw,4.9rem)]">
          {match.home}
          <br />
          {match.away}
        </h1>
        <p className="mt-3 text-[15px] text-plata lg:text-[17px]">
          {match.competition}, {match.round.toLowerCase()}. {formatDate(match.kickoff)}, {formatTime(match.kickoff)}
        </p>
        <button type="button" className="btn-primario pointer-events-auto mt-5 w-full text-[16px] sm:w-auto sm:px-8" onClick={() => setView('stands')}>
          Elegir asiento
        </button>
      </div>
      <div className="sin-barra pointer-events-auto -mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:w-[340px] lg:flex-none lg:flex-col lg:gap-0 lg:px-0" role="group" aria-label="Próximos partidos">
        {matches.map((m) => {
          const on = m.id === matchId
          return (
            <button
              key={m.id}
              type="button"
              aria-pressed={on}
              onClick={() => void selectMatch(m.id)}
              className={`flex flex-none items-baseline gap-3 rounded-lg border px-4 py-3 text-left transition-colors lg:rounded-none lg:border-0 lg:border-l-2 ${on ? 'border-oro bg-white/8' : 'border-white/25 hover:bg-white/8'}`}
            >
              <span className="cifras w-13 flex-none text-[14px] text-plata">{formatShortDate(m.kickoff)}</span>
              <span className={on ? 'font-bold' : 'font-medium'}>{m.away}</span>
              <span className="ml-auto hidden text-[14px] text-plata lg:inline">{m.competition}</span>
            </button>
          )
        })}
      </div>
    </motion.section>
  )
}

export function ViewControls({ desktop }: { desktop: boolean }) {
  const view = useBooking((s) => s.view)
  const { roofClosed, night, toggleNight, toggleRoof, requestRecenter, requestZoom } = useScene()
  const roofVisible = view === 'exterior' || view === 'seat'
  const right = view === 'sector' && desktop ? 424 : 16
  return (
    <motion.div
      animate={{ right }}
      initial={false}
      transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}
      className="superficie pointer-events-auto absolute top-20 flex flex-col rounded-full"
      role="toolbar"
      aria-label="Controles de la vista"
    >
      <button type="button" className="btn-icono" title="Acercar" aria-label="Acercar" onClick={() => requestZoom(1)}>
        <Plus />
      </button>
      <button type="button" className="btn-icono" title="Alejar" aria-label="Alejar" onClick={() => requestZoom(-1)}>
        <Minus />
      </button>
      <button type="button" className="btn-icono" title="Centrar la vista" aria-label="Centrar la vista" onClick={requestRecenter}>
        <Recenter />
      </button>
      <button type="button" className="btn-icono" title={night ? 'Ver de día' : 'Ver de noche'} aria-label={night ? 'Ver de día' : 'Ver de noche'} onClick={toggleNight}>
        {night ? <Sun /> : <Moon />}
      </button>
      {roofVisible && (
        <button type="button" className="btn-icono" title={roofClosed ? 'Abrir la cubierta' : 'Cerrar la cubierta'} aria-label={roofClosed ? 'Abrir la cubierta' : 'Cerrar la cubierta'} onClick={toggleRoof}>
          {roofClosed ? <RoofOpen /> : <RoofClosed />}
        </button>
      )}
    </motion.div>
  )
}

export function SeatViewHud() {
  const seat = useBooking((s) => s.previewSeat)
  const mine = useBooking((s) => s.selection.find((x) => seat && x.sectorId === seat.sectorId && x.row === seat.row && x.seat === seat.seat))
  const { leaveSeat, toggleSeat } = useBooking.getState()
  if (!seat) return null
  const sector = getSector(seat.sectorId)
  return (
    <motion.section
      initial={{ y: 40, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 40, opacity: 0 }}
      transition={{ duration: 0.4, delay: 0.15 }}
      className="superficie pointer-events-auto absolute inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] flex flex-col gap-4 rounded-2xl p-4 sm:inset-x-auto sm:left-1/2 sm:w-max sm:-translate-x-1/2 sm:flex-row sm:items-center sm:gap-8 sm:p-5"
      aria-label="Vista desde el asiento"
    >
      <div className="cifras leading-tight">
        <p className="text-[18px] font-bold">
          Fila {seat.row + 1}, asiento {seat.seat + 1}
        </p>
        <p className="mt-1 text-[14px] text-plata">
          Sector {sector.code}, a {distanceToPitch(seat)} m del campo. Arrastra para mirar.
        </p>
      </div>
      <div className="flex gap-2">
        {mine && (
          <button type="button" className="btn-secundario flex-1" onClick={() => (toggleSeat(mine), leaveSeat())}>
            Quitar
          </button>
        )}
        <button type="button" className="btn-primario flex-1" onClick={leaveSeat}>
          {mine ? 'Me lo quedo' : 'Volver al sector'}
        </button>
      </div>
    </motion.section>
  )
}

/** Resumen de la selección mientras se siguen mirando otras gradas. */
export function CartBar() {
  return (
    <motion.div
      initial={{ y: 40, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 40, opacity: 0 }}
      className="superficie pointer-events-auto absolute inset-x-3 bottom-44 rounded-2xl p-4 lg:right-4 lg:bottom-4 lg:left-auto lg:w-[392px]"
    >
      <CheckoutBar />
    </motion.div>
  )
}

export function Tooltip() {
  const ref = useRef<HTMLDivElement>(null)
  const sectorId = useBooking((s) => s.hoveredSector)
  const seat = useBooking((s) => s.hoveredSeat)
  const seatMap = useBooking((s) => s.seatMap)
  const inventory = useBooking((s) => (s.hoveredSector ? s.inventory[s.hoveredSector] : undefined))

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const el = ref.current
      if (!el) return
      const flipX = e.clientX > window.innerWidth - 260
      const flipY = e.clientY > window.innerHeight - 130
      el.style.transform = `translate(${e.clientX + (flipX ? -16 : 18)}px, ${e.clientY + (flipY ? -14 : 18)}px) translate(${flipX ? '-100%' : '0'}, ${flipY ? '-100%' : '0'})`
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [])

  let body = null
  if (seat && seatMap?.sectorId === seat.sectorId) {
    const status = seatMap.statuses[seatIndex(getSector(seat.sectorId), seat.row, seat.seat)]
    body = (
      <>
        <strong className="block">
          Fila {seat.row + 1}, asiento {seat.seat + 1}
        </strong>
        {status === SeatStatus.Available ? formatPrice(seatMap.rowPrices[seat.row]) : status === SeatStatus.Reserved ? 'Reservado' : 'Ocupado'}
      </>
    )
  } else if (sectorId) {
    const s = getSector(sectorId)
    body = (
      <>
        <strong className="block">Sector {s.code}</strong>
        <span className="block text-[13px] text-noche/75">{sectorName(s)}</span>
        {inventory && (inventory.available ? `${inventory.available} libres desde ${formatPrice(inventory.fromPrice)}` : 'Agotado')}
      </>
    )
  }
  return (
    <div ref={ref} className="pointer-events-none fixed top-0 left-0 z-40 hidden [@media(pointer:fine)]:block" aria-hidden="true">
      {body && <div className="cifras rounded-lg bg-white px-3 py-2 text-[14px] leading-snug text-noche shadow-lg shadow-black/30">{body}</div>}
    </div>
  )
}

export function Notice() {
  const notice = useBooking((s) => s.notice)
  useEffect(() => {
    if (!notice) return
    const id = setTimeout(() => useBooking.setState((s) => (s.notice?.id === notice.id ? { notice: null } : {})), 5500)
    return () => clearTimeout(id)
  }, [notice])
  return (
    <div className="pointer-events-none absolute inset-x-0 top-20 z-30 flex justify-center px-16" role="status">
      <AnimatePresence mode="wait">
        {notice && (
          <motion.p key={notice.id} initial={{ y: -16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -16, opacity: 0 }} className="max-w-md rounded-xl bg-white px-4 py-3 text-[14.5px] font-medium text-noche shadow-xl shadow-black/30">
            {notice.text}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}
