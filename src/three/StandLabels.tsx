import { Html } from '@react-three/drei'
import { useBooking } from '@/store/useBooking'
import { STANDS } from '@/venue/config'
import type { StandId } from '@/venue/types'

const POSITION: Record<StandId, [number, number, number]> = {
  este: [104, 62, 0],
  oeste: [-104, 62, 0],
  norte: [0, 62, -122],
  sur: [0, 62, 122],
}

/** Rótulos para orientarse en la vista de gradas. */
export function StandLabels() {
  const show = useBooking((s) => s.view === 'stands' && !s.stand)
  const setZone = useBooking((s) => s.setZone)
  if (!show) return null
  return STANDS.map((s) => (
    <Html key={s.id} position={POSITION[s.id]} center zIndexRange={[5, 0]}>
      <button type="button" tabIndex={-1} className="stand-label hidden lg:block" onClick={() => setZone({ stand: s.id })}>
        {s.name}
      </button>
    </Html>
  ))
}
