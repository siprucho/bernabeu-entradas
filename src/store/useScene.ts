import { create } from 'zustand'

export type Quality = 'high' | 'low'

function detectWebGL() {
  try {
    return !!document.createElement('canvas').getContext('webgl2')
  } catch {
    return false
  }
}

interface SceneState {
  webgl: boolean
  roofClosed: boolean
  night: boolean
  quality: Quality
  ready: boolean
  /** Cambia para pedir a la cámara que vuelva al encuadre de la vista actual. */
  recenter: number
  zoom: { id: number; dir: 1 | -1 }
  toggleRoof(): void
  toggleNight(): void
  setQuality(q: Quality): void
  setReady(): void
  requestRecenter(): void
  requestZoom(dir: 1 | -1): void
}

const params = new URLSearchParams(typeof location === 'undefined' ? '' : location.search)
const forced = params.get('calidad')
export const qualityIsForced = forced === 'alta' || forced === 'baja'

function initialQuality(): Quality {
  if (forced === 'alta') return 'high'
  if (forced === 'baja') return 'low'
  if (typeof matchMedia === 'undefined') return 'high'
  return matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency ?? 8) <= 4 ? 'low' : 'high'
}

export const useScene = create<SceneState>((set) => ({
  webgl: detectWebGL(),
  roofClosed: false,
  night: true,
  quality: initialQuality(),
  ready: false,
  recenter: 0,
  zoom: { id: 0, dir: 1 },
  toggleRoof: () => set((s) => ({ roofClosed: !s.roofClosed })),
  toggleNight: () => set((s) => ({ night: !s.night })),
  setQuality: (quality) => set({ quality }),
  setReady: () => set({ ready: true }),
  requestRecenter: () => set((s) => ({ recenter: s.recenter + 1 })),
  requestZoom: (dir) => set((s) => ({ zoom: { id: s.zoom.id + 1, dir } })),
}))
