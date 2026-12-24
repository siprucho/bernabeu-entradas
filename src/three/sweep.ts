import { BufferGeometry, Float32BufferAttribute } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { curveAt, PERIMETER, sampleRange } from '@/venue/curve'

export type Profile = [d: number, h: number][]

interface SweepOptions {
  t0?: number
  t1?: number
  /** `metric`: metros; `unit`: 0..1 a lo largo y a lo ancho. */
  uv?: 'metric' | 'unit'
  flipU?: boolean
  arcStep?: number
}

/**
 * Barre un perfil (distancia, altura) alrededor del estadio. La cara visible queda a la
 * izquierda del sentido del perfil: hacia fuera -> mira arriba, hacia arriba -> mira al campo,
 * hacia abajo -> mira a la calle, hacia dentro -> mira al suelo.
 */
export function sweep(profile: Profile, { t0 = 0, t1 = PERIMETER, uv = 'metric', flipU = false, arcStep }: SweepOptions = {}) {
  const ts = sampleRange(t0, t1, arcStep)
  const pts = ts.map((t) => curveAt(t))
  const pos: number[] = []
  const nor: number[] = []
  const uvs: number[] = []
  const idx: number[] = []
  let v = 0
  const total = profile.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - profile[i][0], p[1] - profile[i][1]), 0)
  for (let j = 0; j < profile.length - 1; j++) {
    const [d0, h0] = profile[j]
    const [d1, h1] = profile[j + 1]
    const len = Math.hypot(d1 - d0, h1 - h0)
    if (len < 1e-6) continue
    const nd = -(h1 - h0) / len
    const nh = (d1 - d0) / len
    const base = pos.length / 3
    for (let i = 0; i < ts.length; i++) {
      const p = pts[i]
      let u = uv === 'unit' ? (ts[i] - t0) / (t1 - t0) : ts[i]
      if (flipU) u = -u
      pos.push(p.x + p.nx * d0, h0, p.z + p.nz * d0, p.x + p.nx * d1, h1, p.z + p.nz * d1)
      nor.push(p.nx * nd, nh, p.nz * nd, p.nx * nd, nh, p.nz * nd)
      const k = uv === 'unit' ? total : 1
      uvs.push(u, v / k, u, (v + len) / k)
    }
    for (let i = 0; i < ts.length - 1; i++) {
      const a = base + i * 2
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
    }
    v += len
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  g.setIndex(idx)
  return g
}

export const merge = (gs: BufferGeometry[]) => mergeGeometries(gs)!
