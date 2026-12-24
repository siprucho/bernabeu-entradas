import { memo } from 'react'
import { useBooking } from '@/store/useBooking'
import { TIER_BY_ID, tierEnd } from '@/venue/config'
import { curveAt, sampleRange } from '@/venue/curve'
import { SECTORS, sectorName } from '@/venue/layout'
import type { Sector } from '@/venue/types'

function outline(s: Sector) {
  const t = TIER_BY_ID[s.tier]
  const ts = sampleRange(s.t0 + 0.4, s.t1 - 0.4, 8)
  const pt = (t: number, d: number) => {
    const p = curveAt(t, d)
    return `${p.x.toFixed(1)} ${p.z.toFixed(1)}`
  }
  const inner = s.tier === 'baja' ? t.d0 : t.d0 + 1.6
  return `M${ts.map((x) => pt(x, inner)).join('L')}L${ts.reverse().map((x) => pt(x, tierEnd(t).d)).join('L')}Z`
}

const PATHS = SECTORS.map((sector) => ({ sector, d: outline(sector) }))

/** Planta del estadio con el norte arriba, generada con la misma geometría que el modelo 3D. */
export const StadiumPlan = memo(function StadiumPlan({ className, interactive = false }: { className?: string; interactive?: boolean }) {
  const stand = useBooking((s) => s.stand)
  const tier = useBooking((s) => s.tier)
  const sectorId = useBooking((s) => s.sectorId)
  const hovered = useBooking((s) => s.hoveredSector)
  const { openSector, hoverSector } = useBooking.getState()
  const current = SECTORS.find((s) => s.id === sectorId)
  return (
    <svg viewBox="-100 -119 200 238" className={className} role="img" aria-label={current ? `Ubicación en el estadio: ${sectorName(current)}` : 'Planta del estadio con el norte arriba'}>
      <rect x="-34" y="-52.5" width="68" height="105" rx="1" fill="#2c7032" stroke="#fff" strokeOpacity="0.7" strokeWidth="0.8" />
      <path d="M-34 0H34" stroke="#fff" strokeOpacity="0.7" strokeWidth="0.8" />
      <circle r="9.15" fill="none" stroke="#fff" strokeOpacity="0.7" strokeWidth="0.8" />
      {PATHS.map(({ sector, d }) => {
        const inZone = (!stand || sector.stand === stand) && (!tier || sector.tier === tier)
        const active = sector.id === sectorId || sector.id === hovered
        const fill = active ? 'var(--color-oro)' : sectorId ? '#2a3d78' : inZone ? (stand || tier ? '#fff' : '#5b7ee0') : '#24356b'
        return (
          <path
            key={sector.id}
            d={d}
            fill={fill}
            style={{ transition: 'fill .25s', cursor: interactive ? 'pointer' : undefined }}
            {...(interactive ? { onClick: () => void openSector(sector.id), onPointerEnter: () => hoverSector(sector.id), onPointerLeave: () => hoverSector(null) } : {})}
          />
        )
      })}
    </svg>
  )
})
