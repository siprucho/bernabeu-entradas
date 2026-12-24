import { useThree } from '@react-three/fiber'
import type { View } from '@/store/useBooking'

export const RAIL_W = 336
export const PANEL_W = 408
export const SHEET_RATIO = 0.5

/** Parte del lienzo que tapa la interfaz en cada vista, en píxeles. */
export function insetsFor(view: View, w: number, h: number) {
  if (w >= 1024 && view === 'exterior') return { left: 0, right: 0, top: 0, bottom: h * 0.2 }
  if (w >= 1024) return { left: view === 'stands' ? RAIL_W + 56 : 0, right: view === 'sector' ? PANEL_W : 0, top: 72, bottom: 0 }
  if (view === 'exterior') return { left: 0, right: 0, top: 0, bottom: h * 0.36 }
  if (view === 'stands') return { left: 0, right: 0, top: 120, bottom: h * 0.2 }
  if (view === 'sector') return { left: 0, right: 0, top: 60, bottom: h * SHEET_RATIO }
  return { left: 0, right: 0, top: 0, bottom: 0 }
}

export function useInsets(view: View) {
  const { width, height } = useThree((s) => s.size)
  return insetsFor(view, width, height)
}
