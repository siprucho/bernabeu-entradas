import type { StandId, TierId, TierSpec } from './types'

export const PITCH = { length: 105, width: 68 }

/** Rectángulo redondeado que delimita el césped y del que se desplaza todo el graderío. */
export const BASE = { halfX: 40, halfZ: 58.5, radius: 12, refOffset: 28 }

export const TIERS: TierSpec[] = [
  { id: 'baja', name: 'Grada baja', shortName: 'Baja', d0: 0, h0: 1, rows: 22, rowDepth: 0.85, rowRise: 0.33, seatPitch: 0.52, blocks: { lateral: 7, fondo: 5 }, codePrefix: 1 },
  { id: 'a1', name: 'Primer anfiteatro', shortName: '1.er anf.', d0: 17, h0: 11.2, rows: 14, rowDepth: 0.82, rowRise: 0.45, seatPitch: 0.52, blocks: { lateral: 7, fondo: 6 }, codePrefix: 2 },
  { id: 'vip', name: 'VIP y hospitality', shortName: 'VIP', d0: 27, h0: 20.5, rows: 4, rowDepth: 1.1, rowRise: 0.5, seatPitch: 0.68, blocks: { lateral: 4, fondo: 3 }, codePrefix: 9 },
  { id: 'a2', name: 'Segundo anfiteatro', shortName: '2.º anf.', d0: 29.5, h0: 26, rows: 13, rowDepth: 0.8, rowRise: 0.52, seatPitch: 0.51, blocks: { lateral: 8, fondo: 6 }, codePrefix: 3 },
  { id: 'a3', name: 'Tercer anfiteatro', shortName: '3.er anf.', d0: 38, h0: 36, rows: 12, rowDepth: 0.8, rowRise: 0.58, seatPitch: 0.51, blocks: { lateral: 8, fondo: 6 }, codePrefix: 4 },
  { id: 'a4', name: 'Cuarto anfiteatro', shortName: '4.º anf.', d0: 46, h0: 46, rows: 13, rowDepth: 0.8, rowRise: 0.62, seatPitch: 0.51, blocks: { lateral: 8, fondo: 6 }, codePrefix: 5 },
]

export const TIER_BY_ID = Object.fromEntries(TIERS.map((t) => [t.id, t])) as Record<TierId, TierSpec>

export const STANDS: { id: StandId; name: string; shortName: string }[] = [
  { id: 'este', name: 'Lateral este', shortName: 'Este' },
  { id: 'oeste', name: 'Lateral oeste', shortName: 'Oeste' },
  { id: 'norte', name: 'Fondo norte', shortName: 'Norte' },
  { id: 'sur', name: 'Fondo sur', shortName: 'Sur' },
]

export const STAND_NAME = Object.fromEntries(STANDS.map((s) => [s.id, s.name])) as Record<StandId, string>

export const tierEnd = (t: TierSpec) => ({ d: t.d0 + t.rows * t.rowDepth, h: t.h0 + (t.rows - 1) * t.rowRise })
