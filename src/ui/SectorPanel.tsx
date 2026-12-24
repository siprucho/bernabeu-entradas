import { motion } from 'framer-motion'
import { formatInt } from '@/lib/format'
import { SeatStatus } from '@/services/types'
import { useBooking } from '@/store/useBooking'
import { getSector, sectorName } from '@/venue/layout'
import { Back } from './icons'
import { CheckoutBar, Quantity, SeatList } from './Order'
import { SeatPicker } from './SeatPicker'
import { StadiumPlan } from './StadiumPlan'
import { SEAT_COLORS } from './tokens'

export function SectorPanel({ sectorId, desktop }: { sectorId: string; desktop: boolean }) {
  const sector = getSector(sectorId)
  const seatMap = useBooking((s) => s.seatMap)
  const selection = useBooking((s) => s.selection)
  const setView = useBooking((s) => s.setView)

  const count = (status: SeatStatus) => seatMap?.statuses.reduce((n, s) => n + (s === status ? 1 : 0), 0) ?? 0
  const mine = selection.filter((s) => s.sectorId === sectorId).length
  const states = [
    { name: 'Libres', color: SEAT_COLORS.available, n: count(SeatStatus.Available) - mine },
    { name: 'Ocupados', color: SEAT_COLORS.occupied, n: count(SeatStatus.Occupied) },
    { name: 'Reservados', color: SEAT_COLORS.reserved, n: count(SeatStatus.Reserved) },
    { name: 'Tuyos', color: SEAT_COLORS.selected, n: mine },
  ]

  return (
    <motion.aside
      aria-label={`Sector ${sector.code}`}
      initial={desktop ? { x: 60, opacity: 0 } : { y: '100%' }}
      animate={desktop ? { x: 0, opacity: 1 } : { y: 0 }}
      exit={desktop ? { x: 60, opacity: 0 } : { y: '100%' }}
      transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}
      className="superficie pointer-events-auto absolute inset-x-0 bottom-0 flex h-[50%] flex-col rounded-t-2xl lg:inset-x-auto lg:top-20 lg:right-4 lg:bottom-4 lg:h-auto lg:w-[392px] lg:rounded-2xl"
    >
      <div className="scroll-fino flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 pt-4 pb-3 lg:gap-5">
        <header className="flex items-start gap-3">
          <button type="button" className="btn-icono -ml-3" aria-label="Volver a las gradas" onClick={() => setView('stands')}>
            <Back />
          </button>
          <div className="min-w-0 flex-1 pt-1">
            <h2 className="rotulo text-[26px] whitespace-nowrap lg:text-[29px]">Sector {sector.code}</h2>
            <p className="mt-1.5 text-plata">{sectorName(sector)}</p>
          </div>
          <StadiumPlan className="-my-1 h-[78px] flex-none lg:h-[112px]" />
        </header>

        <div>
          <div className="flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
            {seatMap && states.map((s) => s.n > 0 && <motion.span key={s.name} layout style={{ background: s.color, flexGrow: s.n, flexBasis: 0, minWidth: 3 }} />)}
            {!seatMap && <span className="flex-1 bg-white/10" />}
          </div>
          <dl className="cifras mt-2.5 grid grid-cols-4 gap-2 text-[13px]">
            {states.map((s) => (
              <div key={s.name}>
                <dt className="flex items-center gap-1.5 text-plata">
                  <span className="size-2.5 flex-none rounded-t-[4px] rounded-b-[1px]" style={{ background: s.color }} />
                  {s.name}
                </dt>
                <dd className="text-[16px] font-bold">{seatMap ? formatInt(s.n) : '–'}</dd>
              </div>
            ))}
          </dl>
        </div>

        <SeatPicker sector={sector} />
        <Quantity />
        {selection.length ? (
          <SeatList />
        ) : (
          <p className="text-[14px] text-plata">Toca una butaca en el estadio o en la fila de arriba. Con el botón de sumar te damos la mejor libre y, después, las contiguas.</p>
        )}
      </div>
      <footer className="border-t border-white/12 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <CheckoutBar />
      </footer>
    </motion.aside>
  )
}
