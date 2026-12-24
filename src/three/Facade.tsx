import { useMemo } from 'react'
import { BufferGeometry, DoubleSide, Float32BufferAttribute } from 'three'
import { curveAt, PERIMETER } from '@/venue/curve'
import { merge, sweep } from './sweep'
import { interiorTexture } from './textures'

const SLATS = 44
const SAMPLES = 280
const H0 = 7
const H1 = 55

/** Pliegues diagonales donde las lamas se abren y dejan ver el interior. */
const FOLDS = [
  { t: 0.075, width: 24, lean: 62 },
  { t: 0.225, width: 15, lean: -34 },
  { t: 0.415, width: 34, lean: 80 },
  { t: 0.575, width: 30, lean: -66 },
  { t: 0.735, width: 15, lean: 34 },
  { t: 0.93, width: 20, lean: -46 },
]

function openness(t: number, v: number) {
  let o = 0
  for (const f of FOLDS) {
    let dt = t - f.t * PERIMETER - (v - 0.5) * f.lean
    dt -= Math.round(dt / PERIMETER) * PERIMETER
    o += Math.exp(-((dt / f.width) ** 2))
  }
  return Math.min(1, o)
}

function buildSlats() {
  const pos: number[] = []
  const idx: number[] = []
  for (let j = 0; j <= SLATS; j++) {
    const base = pos.length / 3
    for (let i = 0; i <= SAMPLES; i++) {
      const t = (i / SAMPLES) * PERIMETER
      const v = j / SLATS
      const o = openness(t, v)
      const bell = Math.sin(Math.PI * v)
      const h = H0 + v * (H1 - H0) + Math.sin((t / PERIMETER) * Math.PI * 6 + v * 3) * 1.5 * bell
      const d = 60 + 6.5 * Math.pow(bell, 0.8) + Math.sin((t / PERIMETER) * Math.PI * 8) * 0.8 * bell - o * 1.4 * bell
      const angle = 1.2 - o * 1.22
      const half = 0.58
      const p = curveAt(t)
      const cd = Math.cos(angle) * half
      const ch = Math.sin(angle) * half
      pos.push(p.x + p.nx * (d - cd), h + ch, p.z + p.nz * (d - cd))
      pos.push(p.x + p.nx * (d + cd), h - ch, p.z + p.nz * (d + cd))
    }
    for (let i = 0; i < SAMPLES; i++) {
      const a = base + i * 2
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

export function Facade({ night }: { night: boolean }) {
  const { slats, core, canopy, base, texture } = useMemo(() => {
    const wall = sweep([[58, H1], [58, 0]])
    const uv = wall.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / (PERIMETER / 14), 1 - uv.getY(i) / H1)
    return {
      slats: buildSlats(),
      core: wall,
      canopy: merge([sweep([[57, 6.4], [66, 6.4], [66, 5.9], [57, 5.9]]), sweep([[57, H1 + 1.2], [60.4, H1 + 1.2], [60.4, H1 - 0.4]])]),
      base: sweep([[58, 0.05], [96, 0.05]]),
      texture: interiorTexture(),
    }
  }, [])
  return (
    <group>
      <mesh geometry={slats} castShadow receiveShadow>
        <meshStandardMaterial color="#dbe2ee" metalness={0.86} roughness={0.34} side={DoubleSide} emissive="#3f62b8" emissiveIntensity={night ? 0.1 : 0} />
      </mesh>
      <mesh geometry={core}>
        <meshStandardMaterial color="#0d1734" emissive="#ffffff" emissiveMap={texture} emissiveIntensity={night ? 1.5 : 0.12} roughness={0.35} metalness={0.3} />
      </mesh>
      <mesh geometry={canopy} castShadow>
        <meshStandardMaterial color="#e4e9f2" metalness={0.6} roughness={0.4} />
      </mesh>
      <mesh geometry={base} receiveShadow>
        <meshStandardMaterial color={night ? '#39435a' : '#a9adb3'} roughness={0.95} />
      </mesh>
    </group>
  )
}
