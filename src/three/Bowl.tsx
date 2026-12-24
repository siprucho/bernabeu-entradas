import { useMemo } from 'react'
import { BoxGeometry, type BufferGeometry, Color, InstancedMesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, type Texture } from 'three'
import { TIERS, tierEnd } from '@/venue/config'
import { curveAt, PERIMETER } from '@/venue/curve'
import { SECTORS } from '@/venue/layout'
import { merge, sweep, type Profile } from './sweep'

const FRONT = 0.95 // pasillo y antepecho por delante de la primera fila

function buildStructure() {
  const concrete: BufferGeometry[] = []
  const walls: BufferGeometry[] = []
  const glass: BufferGeometry[] = []
  const rails: BufferGeometry[] = []
  TIERS.forEach((tier, i) => {
    const end = tierEnd(tier)
    const front = tier.d0 - FRONT
    const floor = tier.h0
    // Graderío: antepecho, pasillo y escalones
    const steps: Profile = [
      [front, i === 0 ? 0 : floor - 1.15],
      [front, floor + 0.55],
      [front + 0.16, floor + 0.55],
      [front + 0.16, floor],
    ]
    for (let r = 0; r < tier.rows; r++) {
      const d = tier.d0 + r * tier.rowDepth
      const h = tier.h0 + r * tier.rowRise
      if (r > 0) steps.push([d, h])
      steps.push([d + tier.rowDepth, h])
    }
    concrete.push(sweep(steps))
    rails.push(sweep([[front + 0.02, floor + 0.98], [front + 0.02, floor + 1.06], [front + 0.12, floor + 1.06]]))
    glass.push(sweep([[front + 0.07, floor + 0.55], [front + 0.07, floor + 0.98]]))

    const top = TIERS[i + 1]
    const ceiling = tier.id === 'vip' ? end.h + 3.2 : top ? top.h0 - 1.15 : end.h + 5
    walls.push(sweep([[end.d, end.h], [end.d, Math.max(end.h + 2.4, Math.min(ceiling, end.h + 5))]]))
    // Forjado inferior
    if (i > 0) walls.push(sweep([[end.d + 0.6, end.h - 1.4], [front, floor - 1.15]]))
  })
  const last = tierEnd(TIERS[TIERS.length - 1])
  walls.push(sweep([[last.d, last.h + 2.4], [last.d + 1.2, last.h + 2.4], [last.d + 1.2, 0]]))
  return { concrete: merge(concrete), walls: merge(walls), glass: merge(glass), rails: merge(rails) }
}

/** Peldaños de las escaleras radiales, a media altura entre filas. */
function buildStairs(material: MeshStandardMaterial) {
  const o = new Object3D()
  const total = SECTORS.reduce((n, s) => n + s.rows * 2, 0)
  const mesh = new InstancedMesh(new BoxGeometry(1.15, 0.24, 1), material, total)
  let k = 0
  for (const s of SECTORS) {
    const tier = TIERS.find((t) => t.id === s.tier)!
    for (let r = 0; r < tier.rows; r++)
      for (const half of [0, 1]) {
        const p = curveAt(s.t0, tier.d0 + (r + 0.25 + half * 0.5) * tier.rowDepth)
        o.position.set(p.x, tier.h0 + (r + (half ? 0.5 : 0)) * tier.rowRise - 0.06, p.z)
        o.rotation.y = Math.atan2(-p.nx, -p.nz)
        o.scale.set(1, 1, tier.rowDepth / 2)
        o.updateMatrix()
        mesh.setMatrixAt(k++, o.matrix)
      }
  }
  mesh.receiveShadow = true
  return mesh
}

/** Bocas de acceso iluminadas en el muro trasero de cada nivel. */
function buildVomitories(material: MeshBasicMaterial) {
  const o = new Object3D()
  const list = SECTORS.filter((s) => s.tier !== 'vip')
  const mesh = new InstancedMesh(new BoxGeometry(2.2, 2.1, 0.16), material, list.length)
  list.forEach((s, i) => {
    const tier = TIERS.find((t) => t.id === s.tier)!
    const end = tierEnd(tier)
    const p = curveAt(s.t0, end.d - 0.05)
    o.position.set(p.x, end.h + 1.05, p.z)
    o.rotation.y = Math.atan2(-p.nx, -p.nz)
    o.updateMatrix()
    mesh.setMatrixAt(i, o.matrix)
  })
  return mesh
}

/** Palcos: frente acristalado con separadores detrás de las filas VIP. */
function buildSuites(material: MeshStandardMaterial) {
  const vip = TIERS.find((t) => t.id === 'vip')!
  const end = tierEnd(vip)
  const n = 128
  const o = new Object3D()
  const mesh = new InstancedMesh(new BoxGeometry(0.22, 3.2, 1.1), material, n)
  for (let i = 0; i < n; i++) {
    const p = curveAt((i / n) * PERIMETER, end.d - 0.3)
    o.position.set(p.x, end.h + 1.6, p.z)
    o.rotation.y = Math.atan2(-p.nx, -p.nz)
    o.updateMatrix()
    mesh.setMatrixAt(i, o.matrix)
  }
  return { fins: mesh, window: sweep([[end.d - 0.04, end.h + 0.5], [end.d - 0.04, end.h + 3]]) }
}

export function Bowl({ led, night }: { led: Texture; night: boolean }) {
  const parts = useMemo(() => {
    const stairMat = new MeshStandardMaterial({ color: '#aeb8ca', roughness: 0.9 })
    const doorMat = new MeshBasicMaterial({ color: new Color('#c99a55') })
    const finMat = new MeshStandardMaterial({ color: '#c9a656', metalness: 0.8, roughness: 0.35 })
    const ribbons = TIERS.filter((t) => t.id === 'a1' || t.id === 'a2' || t.id === 'a4').map((t) =>
      sweep([[t.d0 - FRONT - 0.06, t.h0 - 0.75], [t.d0 - FRONT - 0.06, t.h0 + 0.3]], { uv: 'metric' }),
    )
    for (const g of ribbons) {
      const uv = g.attributes.uv
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / (PERIMETER / 14), i % 2)
    }
    return {
      ...buildStructure(),
      stairs: buildStairs(stairMat),
      doors: buildVomitories(doorMat),
      suites: buildSuites(finMat),
      ribbons: merge(ribbons),
      glassMat: new MeshPhysicalMaterial({ color: '#9fc0ff', transparent: true, opacity: 0.16, roughness: 0.05, depthWrite: false }),
    }
  }, [])

  return (
    <group>
      <mesh geometry={parts.concrete} castShadow receiveShadow>
        <meshStandardMaterial color="#6f7a90" roughness={0.92} />
      </mesh>
      <mesh geometry={parts.walls} castShadow receiveShadow>
        <meshStandardMaterial color="#3b465e" roughness={0.95} />
      </mesh>
      <mesh geometry={parts.rails}>
        <meshStandardMaterial color="#dfe6f2" metalness={0.8} roughness={0.3} />
      </mesh>
      <mesh geometry={parts.glass} material={parts.glassMat} />
      <mesh geometry={parts.suites.window}>
        <meshStandardMaterial color="#2a2316" emissive="#ffca7a" emissiveIntensity={night ? 0.85 : 0.25} roughness={0.1} metalness={0.4} />
      </mesh>
      <mesh geometry={parts.ribbons}>
        <meshBasicMaterial map={led} color={night ? '#ffffff' : '#c4c9d6'} toneMapped={false} />
      </mesh>
      <primitive object={parts.stairs} />
      <primitive object={parts.doors} />
      <primitive object={parts.suites.fins} />
    </group>
  )
}
