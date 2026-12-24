import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { BoxGeometry, Color, CylinderGeometry, Group, InstancedMesh, Material, MeshBasicMaterial, MeshStandardMaterial, Object3D, Shape, ShapeGeometry, type Texture } from 'three'
import { useBooking } from '@/store/useBooking'
import { useScene } from '@/store/useScene'
import { curveAt, PERIMETER } from '@/venue/curve'
import { merge, sweep, type Profile } from './sweep'
import { roofTexture } from './textures'

/** Borde interior de la cubierta fija: el hueco coincide casi con el terreno de juego. */
const EDGE = -5
const OPEN_X = 40 + EDGE
const OPEN_Z = 58.5 + EDGE
const PANELS = 5
const PANEL_LEN = OPEN_Z / PANELS

const TOP: Profile = [[EDGE, 61], [EDGE, 64.2], [8, 64.6], [24, 63.8], [40, 61.6], [52, 58.8], [60, 55.6]]
const UNDER: Profile = [[59, 55.2], [40, 58.4], [20, 60.4], [EDGE, 61]]

function buildTrusses(material: Material) {
  const o = new Object3D()
  const n = 72
  const mesh = new InstancedMesh(new BoxGeometry(0.5, 1.5, 1), material, n * 2)
  for (let i = 0; i < n; i++) {
    const t = (i / n) * PERIMETER
    const spans = [[EDGE, 24, 60.1, 59.4], [24, 58, 59.4, 54.6]]
    spans.forEach(([a, b, ha, hb], k) => {
      const p = curveAt(t, (a + b) / 2)
      o.position.set(p.x, (ha + hb) / 2, p.z)
      o.rotation.set(0, 0, 0)
      o.rotation.order = 'YXZ'
      o.rotation.y = Math.atan2(p.nx, p.nz)
      o.rotation.x = Math.atan2(ha - hb, b - a)
      o.scale.set(1, 1, Math.hypot(b - a, ha - hb))
      o.updateMatrix()
      mesh.setMatrixAt(i * 2 + k, o.matrix)
    })
  }
  return mesh
}

function buildLamps(material: Material) {
  const o = new Object3D()
  const n = 96
  const mesh = new InstancedMesh(new BoxGeometry(2.6, 0.35, 1), material, n)
  for (let i = 0; i < n; i++) {
    const p = curveAt((i / n) * PERIMETER, 1.5)
    o.position.set(p.x, 58.9, p.z)
    o.rotation.y = Math.atan2(p.nx, p.nz)
    o.updateMatrix()
    mesh.setMatrixAt(i, o.matrix)
  }
  return mesh
}

/** Lama móvil: membrana ligeramente abovedada sobre cerchas transversales. */
function buildPanel() {
  const skin = new CylinderGeometry(210, 210, PANEL_LEN - 0.35, 14, 1, true, -0.178, 0.356)
  skin.rotateX(Math.PI / 2)
  skin.rotateZ(Math.PI)
  const pos = skin.attributes.position
  // La sección cilíndrica queda centrada en el eje; se baja para apoyar los extremos en el raíl.
  let max = -Infinity
  for (let i = 0; i < pos.count; i++) max = Math.max(max, Math.abs(pos.getY(i)))
  const up = pos.getY(0) > 0 ? 1 : -1
  if (up < 0) skin.rotateZ(Math.PI)
  skin.translate(0, -max + 3.4, 0)
  const ribs = []
  for (const z of [-PANEL_LEN / 2 + 0.4, 0, PANEL_LEN / 2 - 0.4])
    for (let i = 0; i < 8; i++) {
      const b = new BoxGeometry((OPEN_X * 2 + 4) / 8, 0.55, 0.45)
      const x = (i - 3.5) * ((OPEN_X * 2 + 4) / 8)
      b.translate(x, 2.5 - (x * x) / 420, z)
      ribs.push(b)
    }
  // Faldones laterales y frontón del extremo, para que la bóveda cierre contra la cubierta fija.
  const skirts = merge([-1, 1].map((s) => new BoxGeometry(0.3, 2, PANEL_LEN - 0.35).translate(s * 37.1, -0.8, 0)))
  const arch = new Shape().moveTo(-37.2, -1.7)
  for (let i = 0; i <= 20; i++) {
    const x = -37.2 + (74.4 * i) / 20
    arch.lineTo(x, 3.35 - (210 - Math.sqrt(210 * 210 - x * x)))
  }
  arch.lineTo(37.2, -1.7)
  return { skin, ribs: merge(ribs), skirts, gable: new ShapeGeometry(arch) }
}

export function Roof({ led, night }: { led: Texture; night: boolean }) {
  const group = useRef<Group>(null)
  const panels = useRef<(Group | null)[]>([])
  const closing = useRef(0)
  const presence = useRef(1)

  const p = useMemo(() => {
    const seams = roofTexture()
    const topGeo = sweep(TOP, { arcStep: 1.25 })
    const uv = topGeo.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 24, uv.getY(i) / 24)
    const metal = new MeshStandardMaterial({ map: seams, bumpMap: seams, bumpScale: 0.6, color: '#e6ebf4', metalness: 0.72, roughness: 0.4 })
    const under = new MeshStandardMaterial({ color: '#66728c', roughness: 0.85 })
    const truss = new MeshStandardMaterial({ color: '#d5dcea', metalness: 0.5, roughness: 0.5 })
    const lamp = new MeshBasicMaterial({ color: new Color(3.4, 3.7, 4.4) })
    const skin = new MeshStandardMaterial({ color: '#eef2fa', metalness: 0.25, roughness: 0.45, side: 2, emissive: '#b9ccff', emissiveIntensity: 0 })
    const screen = new MeshBasicMaterial({ map: led, toneMapped: false })
    const ringIn = sweep([[EDGE - 0.9, 55.6], [EDGE - 0.9, 60.2]])
    const ringOut = sweep([[EDGE - 0.3, 60.2], [EDGE - 0.3, 55.6]], { flipU: true })
    ;[ringIn, ringOut].forEach((g, side) => {
      const a = g.attributes.uv
      for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) / (PERIMETER / 4), side ? 1 - (i % 2) : i % 2)
    })
    const ringEdge = merge([sweep([[EDGE - 0.9, 60.2], [EDGE - 0.3, 60.2]]), sweep([[EDGE - 0.3, 55.6], [EDGE - 0.9, 55.6]])])
    const halo = merge([sweep([[EDGE - 0.02, 63.2], [EDGE - 0.02, 63.7]])])
    return {
      topGeo,
      underGeo: sweep(UNDER),
      metal,
      under,
      truss,
      lamp,
      skin,
      screen,
      ringIn,
      ringOut,
      ringEdge,
      halo,
      haloMat: new MeshBasicMaterial({ color: new Color(1.2, 1.6, 3) }),
      trusses: buildTrusses(truss),
      lamps: buildLamps(lamp),
      panel: buildPanel(),
      fading: [metal, under, truss, lamp, skin, screen] as Material[],
    }
  }, [led])

  useFrame(({ gl }, dt) => {
    const step = Math.min(dt, 0.1)
    const { view } = useBooking.getState()
    const { roofClosed } = useScene.getState()

    // La cubierta se retira mientras se eligen localidades para poder ver las gradas desde arriba.
    const target = view === 'exterior' || view === 'seat' ? 1 : 0
    const before = presence.current
    presence.current += (target - before) * (1 - Math.exp(-step * 3.6))
    if (Math.abs(target - presence.current) < 0.004) presence.current = target
    const a = presence.current
    if (group.current) {
      const visible = a > 0.01
      if (group.current.visible !== visible) gl.shadowMap.needsUpdate = true
      group.current.visible = visible
      group.current.position.y = (1 - a) * 46
      if (a !== before || a !== 1) {
        const solid = a > 0.985
        for (const m of p.fading) {
          if (m.transparent === solid) {
            m.transparent = !solid
            m.needsUpdate = true
          }
          m.opacity = a
        }
      }
    }

    const c = closing.current
    const goal = roofClosed ? 1 : 0
    if (c !== goal) {
      closing.current = c + Math.sign(goal - c) * Math.min(Math.abs(goal - c), step / 4.5)
      gl.shadowMap.needsUpdate = true
    }
    const e = closing.current * closing.current * (3 - 2 * closing.current)
    panels.current.forEach((g, i) => {
      if (!g) return
      const side = i < PANELS ? 1 : -1
      const k = i % PANELS
      const open = OPEN_Z + PANEL_LEN / 2 + 0.6 + k * 0.7
      const shut = (k + 0.5) * PANEL_LEN
      g.position.set(0, 64.4 + k * 0.34, side * (open + (shut - open) * e))
    })
    p.skin.emissiveIntensity = night ? 0.05 + 0.22 * e : 0
  })

  return (
    <group ref={group}>
      <mesh geometry={p.topGeo} material={p.metal} castShadow={!night} receiveShadow />
      <mesh geometry={p.underGeo} material={p.under} castShadow={!night} />
      <primitive object={p.trusses} />
      <primitive object={p.lamps} />
      <mesh geometry={p.halo} material={p.haloMat} visible={night} />
      <mesh geometry={p.ringIn} material={p.screen} />
      <mesh geometry={p.ringOut} material={p.screen} />
      <mesh geometry={p.ringEdge} material={p.under} />
      {Array.from({ length: PANELS * 2 }, (_, i) => (
        <group key={i} ref={(g) => void (panels.current[i] = g)}>
          <mesh geometry={p.panel.skin} material={p.skin} castShadow={!night} />
          <mesh geometry={p.panel.ribs} material={p.truss} />
          <mesh geometry={p.panel.skirts} material={p.skin} />
          {i % PANELS === PANELS - 1 && <mesh geometry={p.panel.gable} material={p.skin} position-z={(i < PANELS ? 1 : -1) * (PANEL_LEN / 2 - 0.2)} />}
        </group>
      ))}
    </group>
  )
}

