import { CameraControls, CameraControlsImpl } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { Fog, MathUtils, PerspectiveCamera } from 'three'
import { useBooking, type View } from '@/store/useBooking'
import { useScene } from '@/store/useScene'
import { TIER_BY_ID, tierEnd } from '@/venue/config'
import { arcLength } from '@/venue/curve'
import { getSector, sectorCenter, seatPose } from '@/venue/layout'
import type { SeatRef, StandId, TierId } from '@/venue/types'
import { useInsets } from './useInsets'

const { ACTION } = CameraControlsImpl
const FOV: Record<View, number> = { exterior: 36, stands: 38, sector: 40, seat: 66 }
const AZIMUTH: Record<StandId, number> = { este: -90, oeste: 90, norte: 0, sur: 180 }

type Shot = [px: number, py: number, pz: number, tx: number, ty: number, tz: number]

const orbit = (target: [number, number, number], distance: number, azimuthDeg: number, polarDeg: number): Shot => {
  const a = MathUtils.degToRad(azimuthDeg)
  const p = MathUtils.degToRad(polarDeg)
  const [x, y, z] = target
  return [x + distance * Math.sin(p) * Math.sin(a), y + distance * Math.cos(p), z + distance * Math.sin(p) * Math.cos(a), x, y, z]
}

export function CameraRig({ reducedMotion }: { reducedMotion: boolean }) {
  const controls = useRef<CameraControlsImpl>(null)
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const { width, height } = useThree((s) => s.size)
  const view = useBooking((s) => s.view)
  const stand = useBooking((s) => s.stand)
  const tier = useBooking((s) => s.tier)
  const sectorId = useBooking((s) => s.sectorId)
  const seat = useBooking((s) => s.previewSeat)
  const recenter = useScene((s) => s.recenter)
  const zoom = useScene((s) => s.zoom)
  const insets = useInsets(view)
  const offset = useRef({ x: 0, y: 0 })
  const spinning = useRef(true)
  const first = useRef(true)

  /** Distancia para que un objeto de w x h metros quepa en la parte libre de la pantalla. */
  const fit = (w: number, h: number, v: View) => {
    const freeW = Math.max(120, width - insets.left - insets.right)
    const freeH = Math.max(120, height - insets.top - insets.bottom)
    const tan = Math.tan(MathUtils.degToRad(FOV[v]) / 2)
    return Math.max(h / (2 * tan * (freeH / height)), w / (2 * tan * (freeW / height)))
  }

  // En vertical el eje largo del estadio se alinea con el de la pantalla.
  const portrait = width < height

  const standsShot = (st: StandId | null, ti: TierId | null): Shot => {
    if (!st) return portrait ? orbit([0, 8, 0], fit(212, 230, 'stands'), 16, 34) : orbit([0, 8, 0], fit(268, 206, 'stands'), 52, ti ? 34 : 38)
    const lateral = st === 'este' || st === 'oeste'
    const [sx, sz] = { este: [1, 0], oeste: [-1, 0], sur: [0, 1], norte: [0, -1] }[st]
    const r = lateral ? 58 : 76
    return orbit([sx * r, 20, sz * r], fit(lateral ? 178 : 148, 84, 'stands'), AZIMUTH[st], 52)
  }

  const exteriorShot = (): Shot => (portrait ? orbit([0, 22, 0], fit(262, 200, 'exterior'), -28, 60) : orbit([0, 26, 0], fit(330, 168, 'exterior'), -58, 68))

  const sectorShot = (id: string): Shot => {
    const s = getSector(id)
    const t = TIER_BY_ID[s.tier]
    const end = tierEnd(t)
    const c = sectorCenter(s)
    const w = arcLength(s.t0, s.t1, (t.d0 + end.d) / 2)
    const slope = Math.atan2(end.h - t.h0, end.d - t.d0)
    const elevation = Math.min(0.72, slope + 0.16)
    const depth = Math.hypot(end.d - t.d0, end.h - t.h0) * Math.sin(elevation + slope) + 2
    const distance = Math.min(74, Math.max(15, fit(w * 1.08, depth * 1.15, 'sector')))
    const k = distance * Math.cos(elevation)
    return [c.x - c.nx * k, c.y + distance * Math.sin(elevation), c.z - c.nz * k, c.x, c.y, c.z]
  }

  const seatShot = (ref: SeatRef): Shot => {
    const p = seatPose(getSector(ref.sectorId), ref.row, ref.seat)
    const eye = [p.x - p.nx * 0.12, p.y + 1.18, p.z - p.nz * 0.12] as const
    // Mira al círculo central; el objetivo se pone muy cerca para girar la cabeza, no orbitar.
    const d = [-eye[0], 1 - eye[1], -eye[2]]
    const len = Math.hypot(d[0], d[1], d[2])
    return [eye[0], eye[1], eye[2], eye[0] + (d[0] / len) * 0.05, eye[1] + (d[1] / len) * 0.05, eye[2] + (d[2] / len) * 0.05]
  }

  useEffect(() => {
    const c = controls.current
    if (!c) return
    const inSeat = view === 'seat'
    c.minDistance = inSeat ? 0.01 : view === 'sector' ? 3 : view === 'stands' ? 25 : 150
    c.maxDistance = inSeat ? 1 : view === 'sector' ? 140 : 560
    c.minPolarAngle = inSeat ? 0.6 : 0.05
    c.maxPolarAngle = inSeat ? 2.5 : view === 'exterior' ? 1.5 : 1.42
    c.azimuthRotateSpeed = c.polarRotateSpeed = inSeat ? -0.32 : 0.7
    c.dollyToCursor = view === 'stands' || view === 'sector'
    c.minZoom = 1
    c.maxZoom = inSeat ? 3.2 : 1
    c.mouseButtons.left = ACTION.ROTATE
    c.mouseButtons.right = view === 'sector' || view === 'stands' ? ACTION.TRUCK : ACTION.NONE
    c.mouseButtons.wheel = inSeat ? ACTION.ZOOM : ACTION.DOLLY
    c.touches.one = ACTION.TOUCH_ROTATE
    c.touches.two = inSeat ? ACTION.TOUCH_ZOOM : view === 'exterior' ? ACTION.TOUCH_DOLLY_ROTATE : ACTION.TOUCH_DOLLY_TRUCK
    c.touches.three = ACTION.NONE
    c.draggingSmoothTime = 0.09

    let shot: Shot
    if (view === 'seat' && seat) shot = seatShot(seat)
    else if (view === 'sector' && sectorId) shot = sectorShot(sectorId)
    else if (view === 'stands') shot = standsShot(stand, tier)
    else shot = exteriorShot()

    const animate = !first.current && !reducedMotion
    c.smoothTime = view === 'seat' ? 0.5 : 0.62
    void c.zoomTo(1, animate)
    if (first.current && !reducedMotion) {
      // Entrada: la cámara baja desde lo alto hasta el encuadre exterior.
      void c.setLookAt(...orbit([0, 10, 0], fit(300, 170, 'exterior') * 1.25, -130, 24), false)
      c.smoothTime = 1.5
      void c.setLookAt(...shot, true)
    } else void c.setLookAt(...shot, animate)
    first.current = false
    spinning.current = true
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, stand, tier, sectorId, seat, recenter, width >= 1024, width > height])

  useEffect(() => {
    if (!zoom.id) return
    const c = controls.current
    if (!c) return
    c.smoothTime = 0.25
    if (useBooking.getState().view === 'seat') void c.zoomTo(MathUtils.clamp(camera.zoom + zoom.dir * 0.6, 1, 3.2), true)
    else void c.dolly(c.distance * (zoom.dir > 0 ? 0.28 : -0.38), true)
  }, [zoom, camera])

  useEffect(() => {
    const c = controls.current
    const stop = () => {
      spinning.current = false
      c!.smoothTime = 0.25
    }
    c?.addEventListener('controlstart', stop)
    c?.addEventListener('control', stop)
    return () => {
      c?.removeEventListener('controlstart', stop)
      c?.removeEventListener('control', stop)
    }
  }, [])

  useFrame(({ scene }, dt) => {
    const step = Math.min(dt, 0.1)
    if (view === 'exterior' && spinning.current && !reducedMotion) void controls.current?.rotate(step * 0.045, 0, true)
    // La bruma acompaña a la cámara: esconde el final de la ciudad, nunca el estadio.
    if (scene.fog instanceof Fog) {
      const extra = Math.max(0, (controls.current?.distance ?? 0) - 260)
      scene.fog.near = 340 + extra
      scene.fog.far = 1150 + extra
    }
    const k = reducedMotion ? 1 : 1 - Math.exp(-step * 5)
    // El plano cercano se adapta a la vista para no perder precisión de profundidad a lo lejos.
    camera.near = view === 'seat' ? 0.08 : Math.min(8, Math.max(0.1, (controls.current?.distance ?? 1) * 0.02))
    camera.fov += (FOV[view] - camera.fov) * k
    const o = offset.current
    o.x += ((insets.right - insets.left) / 2 - o.x) * k
    o.y += ((insets.bottom - insets.top) / 2 - o.y) * k
    camera.setViewOffset(width, height, Math.round(o.x * 4) / 4, Math.round(o.y * 4) / 4, width, height)
  })

  return <CameraControls ref={controls} makeDefault />
}
