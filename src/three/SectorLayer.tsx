import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useMemo } from 'react'
import { Color, DoubleSide, FrontSide, ShaderMaterial } from 'three'
import { useBooking } from '@/store/useBooking'
import { TIER_BY_ID, tierEnd } from '@/venue/config'
import { SECTORS } from '@/venue/layout'
import type { Sector } from '@/venue/types'
import { sweep } from './sweep'

const GOLD = new Color('#f0c35a')
const WHITE = new Color('#dfe9ff')
const NIGHT = new Color('#050b20')

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`
const fragmentShader = /* glsl */ `
  uniform vec3 uColor; uniform float uFill; uniform float uEdge; uniform float uTime;
  varying vec2 vUv;
  void main() {
    vec2 w = fwidth(vUv);
    vec2 e = min(vUv, 1.0 - vUv) / max(w, 1e-5);
    float line = 1.0 - smoothstep(1.2, 2.6, min(e.x, e.y));
    float sheen = smoothstep(0.0, 1.0, vUv.y) * 0.35 + 0.65;
    float sweepLight = smoothstep(0.12, 0.0, abs(fract(uTime * 0.28) * 1.6 - 0.3 - vUv.y)) * 0.5;
    float a = uFill * (sheen + sweepLight * step(0.01, uEdge)) + line * uEdge;
    gl_FragColor = vec4(uColor * (1.0 + line * uEdge * 0.15), clamp(a, 0.0, 1.0));
    #include <colorspace_fragment>
  }
`

function sectorSurface(s: Sector) {
  const t = TIER_BY_ID[s.tier]
  const end = tierEnd(t)
  return sweep([[t.d0 - 0.4, t.h0 + 0.95], [end.d, end.h + 1.05]], { t0: s.t0 + 0.35, t1: s.t1 - 0.35, uv: 'unit' })
}

/**
 * Una superficie por sector, ligeramente por encima de las butacas. Es a la vez la zona
 * sensible al ratón y la luz que marca el sector señalado, filtrado o abierto.
 */
export function SectorLayer() {
  const items = useMemo(
    () =>
      SECTORS.map((sector) => ({
        sector,
        geometry: sectorSurface(sector),
        material: new ShaderMaterial({
          vertexShader,
          fragmentShader,
          transparent: true,
          depthWrite: false,
          side: FrontSide,
          uniforms: { uColor: { value: WHITE.clone() }, uFill: { value: 0 }, uEdge: { value: 0 }, uTime: { value: 0 } },
        }),
      })),
    [],
  )
  const interactive = useBooking((s) => s.view === 'stands' || s.view === 'sector')

  useFrame(({ clock }, dt) => {
    const { view, stand, tier, hoveredSector, sectorId, seatMap, inventory } = useBooking.getState()
    const filtered = view === 'stands' && (stand !== null || tier !== null)
    const k = 1 - Math.exp(-dt * 9)
    items.forEach(({ sector, material }) => {
      let color = WHITE
      let fill = 0
      let edge = 0
      if (view === 'stands') {
        const match = (!stand || sector.stand === stand) && (!tier || sector.tier === tier)
        const soldOut = inventory[sector.id]?.available === 0
        if (filtered && !match) [color, fill] = [NIGHT, 0.62]
        else if (soldOut) [color, fill] = [NIGHT, 0.5]
        else if (filtered) [color, fill, edge] = [GOLD, 0.2, 0.5]
      } else if (view === 'sector') {
        if (sector.id === sectorId) [color, fill, edge] = [GOLD, seatMap ? 0 : 0.35, 0.95]
        else [color, fill] = [NIGHT, 0.45]
      }
      if (hoveredSector === sector.id && sector.id !== sectorId) [color, fill, edge] = [GOLD, 0.55, 1]
      const u = material.uniforms
      u.uColor.value.lerp(color, k)
      u.uFill.value += (fill - u.uFill.value) * k
      u.uEdge.value += (edge - u.uEdge.value) * k
      u.uTime.value = clock.elapsedTime
      material.visible = u.uFill.value > 0.004 || u.uEdge.value > 0.004
    })
  })

  const { hoverSector, openSector } = useBooking.getState()
  const handlers = (id: string) => ({
    onPointerMove: (e: ThreeEvent<PointerEvent>) => {
      // En el sector abierto mandan las butacas, que quedan justo debajo de esta superficie.
      if (useBooking.getState().sectorId === id) return
      e.stopPropagation()
      document.body.style.cursor = 'pointer'
      if (e.pointerType === 'mouse') hoverSector(id)
    },
    onPointerOut: () => {
      document.body.style.cursor = ''
      if (useBooking.getState().hoveredSector === id) hoverSector(null)
    },
    onClick: (e: ThreeEvent<MouseEvent>) => {
      if (useBooking.getState().sectorId === id) return
      e.stopPropagation()
      if (e.delta < 8) void openSector(id)
    },
  })

  return (
    <group>
      {items.map(({ sector, geometry, material }) => (
        <mesh key={sector.id} geometry={geometry} material={material} renderOrder={5} {...(interactive ? handlers(sector.id) : {})} />
      ))}
      {interactive && <FacadeBlocker />}
    </group>
  )
}

/** Evita que un clic sobre la fachada atraviese el edificio y abra un sector que no se ve. */
function FacadeBlocker() {
  const geometry = useMemo(() => sweep([[60, 56], [64, 25], [60, 0]]), [])
  const stop = (e: ThreeEvent<PointerEvent | MouseEvent>) => e.stopPropagation()
  return (
    <mesh geometry={geometry} onPointerMove={stop} onClick={stop}>
      <meshBasicMaterial visible={false} side={DoubleSide} />
    </mesh>
  )
}
