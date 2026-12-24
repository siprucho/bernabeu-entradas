import { motion } from 'framer-motion'
import { useMemo } from 'react'
import { formatInt, formatPrice } from '@/lib/format'
import { summarize } from '@/store/selectors'
import { useBooking } from '@/store/useBooking'
import { STANDS, TIERS, tierEnd } from '@/venue/config'
import type { TierSpec } from '@/venue/types'
import { StadiumPlan } from './StadiumPlan'

const W = 304
const H = 326
const px = (d: number) => 146 + d * 2.62
const py = (h: number) => H - 14 - h * 5.45

function stairs(t: TierSpec) {
  // Escalones dibujados cada dos filas para que se lean a este tamaño
  let path = `M${px(t.d0)} ${py(t.h0)}`
  for (let r = 0; r < t.rows; r += 2) {
    const n = Math.min(2, t.rows - r)
    path += `V${py(t.h0 + r * t.rowRise)}H${px(t.d0 + (r + n) * t.rowDepth)}`
  }
  return path
}

/** Corte transversal de la grada: cada nivel aparece a su altura real y se elige tocándolo. */
function SectionCut() {
  const tier = useBooking((s) => s.tier)
  const stand = useBooking((s) => s.stand)
  const inventory = useBooking((s) => s.inventory)
  const setZone = useBooking((s) => s.setZone)
  const summaries = useMemo(() => TIERS.map((t) => summarize(inventory, stand, t.id)), [inventory, stand])
  return (
    <div className="relative" style={{ height: H }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="absolute inset-0" aria-hidden="true">
        <path d={`M0 ${H - 13}H${px(0)}`} stroke="#3c8f43" strokeWidth="3" />
        <path d={`M${px(0)} ${H - 13}H${W}V${py(56)}`} fill="none" stroke="var(--color-plata-2)" strokeOpacity="0.4" />
        {TIERS.map((t) => {
          const on = tier === t.id
          const end = tierEnd(t)
          return (
            <g key={t.id}>
              <path d={`M${px(end.d)} ${py(end.h)}H${W}`} stroke="var(--color-plata-2)" strokeOpacity="0.3" />
              <path
                d={stairs(t)}
                fill="none"
                strokeWidth={on ? 5 : 3.5}
                strokeLinejoin="round"
                stroke={on ? 'var(--color-oro)' : tier ? '#4a5f9e' : t.id === 'vip' ? '#c3a665' : '#d5def3'}
                style={{ transition: 'stroke .25s, stroke-width .25s' }}
              />
            </g>
          )
        })}
      </svg>
      {TIERS.map((t, i) => {
        const on = tier === t.id
        const sum = summaries[i]
        const y = py((t.h0 + tierEnd(t).h) / 2)
        return (
          <button
            key={t.id}
            type="button"
            aria-pressed={on}
            onClick={() => setZone({ tier: on ? null : t.id })}
            className="absolute inset-x-0 flex h-10 -translate-y-1/2 flex-col justify-center rounded-md px-2 text-left transition-colors hover:bg-white/8"
            style={{ top: y }}
          >
            <span className={`text-[14px] leading-tight font-semibold ${on ? 'text-oro' : ''}`}>{t.name}</span>
            <span className="cifras text-[12.5px] leading-tight text-plata">{sum.fromPrice === null ? (sum.total ? 'Agotado' : 'Cargando') : `desde ${formatPrice(sum.fromPrice)}`}</span>
          </button>
        )
      })}
    </div>
  )
}

export function ZoneRail() {
  const stand = useBooking((s) => s.stand)
  const tier = useBooking((s) => s.tier)
  const inventory = useBooking((s) => s.inventory)
  const setZone = useBooking((s) => s.setZone)
  const zone = summarize(inventory, stand, tier)
  return (
    <motion.nav
      aria-label="Zonas del estadio"
      initial={{ x: -40, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: -40, opacity: 0 }}
      transition={{ duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }}
      className="superficie scroll-fino pointer-events-auto absolute top-20 left-4 hidden max-h-[calc(100dvh-6rem)] w-[336px] flex-col gap-4 overflow-y-auto rounded-2xl p-4 lg:flex"
    >
      <div className="flex gap-3">
        <StadiumPlan interactive className="w-[150px] flex-none" />
        <div className="flex flex-1 flex-col justify-center gap-1">
          {STANDS.map((s) => {
            const on = stand === s.id
            return (
              <button
                key={s.id}
                type="button"
                aria-pressed={on}
                onClick={() => setZone({ stand: on ? null : s.id })}
                className={`rounded-lg px-3 py-2.5 text-left text-[14px] font-semibold transition-colors ${on ? 'bg-white text-noche' : 'hover:bg-white/10'}`}
              >
                {s.name}
              </button>
            )
          })}
        </div>
      </div>
      <SectionCut />
      <div className="mt-auto flex items-center justify-between gap-3 border-t border-white/12 pt-3 text-[14px]">
        <span className="cifras text-plata" aria-live="polite">
          {zone.total ? `${formatInt(zone.available)} asientos libres` : 'Cargando asientos'}
        </span>
        {(stand || tier) && (
          <button type="button" className="font-semibold underline decoration-oro underline-offset-4" onClick={() => setZone({ stand: null, tier: null })}>
            Ver todo
          </button>
        )}
      </div>
    </motion.nav>
  )
}

/** Versión móvil: dos filas de botones que se desplazan en horizontal. */
export function ZoneChips() {
  const stand = useBooking((s) => s.stand)
  const tier = useBooking((s) => s.tier)
  const inventory = useBooking((s) => s.inventory)
  const setZone = useBooking((s) => s.setZone)
  const zone = summarize(inventory, stand, tier)
  const chip = (on: boolean) => `flex-none rounded-full px-4 h-11 text-[14px] font-semibold border ${on ? 'bg-white text-noche border-white' : 'border-white/25'}`
  return (
    <motion.nav
      aria-label="Zonas del estadio"
      initial={{ y: 60, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 60, opacity: 0 }}
      className="superficie pointer-events-auto absolute inset-x-0 bottom-0 rounded-t-2xl pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden"
    >
      <p className="cifras px-4 pb-2 text-[13.5px] text-plata">
        {zone.total ? `${formatInt(zone.available)} libres${zone.fromPrice === null ? '' : ` desde ${formatPrice(zone.fromPrice)}`}. Toca un sector del estadio.` : 'Cargando asientos'}
      </p>
      <div className="sin-barra flex gap-2 overflow-x-auto px-4 pb-2">
        {STANDS.map((s) => (
          <button key={s.id} type="button" aria-pressed={stand === s.id} className={chip(stand === s.id)} onClick={() => setZone({ stand: stand === s.id ? null : s.id })}>
            {s.name}
          </button>
        ))}
      </div>
      <div className="sin-barra flex gap-2 overflow-x-auto px-4">
        {TIERS.map((t) => (
          <button key={t.id} type="button" aria-pressed={tier === t.id} className={chip(tier === t.id)} onClick={() => setZone({ tier: tier === t.id ? null : t.id })}>
            {t.name}
          </button>
        ))}
      </div>
    </motion.nav>
  )
}
