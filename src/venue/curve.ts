/**
 * Perímetro del estadio: un rectángulo redondeado recorrido en sentido horario
 * (visto desde arriba, norte = -z, este = +x) a partir del centro del lateral este.
 *
 * El parámetro `t` se mide en metros sobre la curva desplazada BASE.refOffset. Como
 * un desplazamiento paralelo conserva las normales, el mismo `t` sirve para cualquier
 * distancia `d` al campo: P(t, d) = base(t) + n(t) · d. Las líneas de t constante son
 * las escaleras radiales entre sectores.
 */
import { BASE } from './config'

const { halfX, halfZ, radius: R, refOffset } = BASE
const REF_R = R + refOffset
const ARC = (Math.PI / 2) * REF_R
const SX = 2 * (halfX - R)
const SZ = 2 * (halfZ - R)

interface Segment {
  kind: 'line' | 'arc'
  t0: number
  t1: number
  x: number
  z: number
  dirX: number
  dirZ: number
  /** Ángulo de la normal al inicio (0 = este, 90° = sur). */
  a0: number
}

const segments: Segment[] = []
{
  let t = 0
  const cx = halfX - R
  const cz = halfZ - R
  const line = (len: number, x: number, z: number, dirX: number, dirZ: number, a0: number) => {
    segments.push({ kind: 'line', t0: t, t1: t + len, x, z, dirX, dirZ, a0 })
    t += len
  }
  const arc = (x: number, z: number, a0: number) => {
    segments.push({ kind: 'arc', t0: t, t1: t + ARC, x, z, dirX: 0, dirZ: 0, a0 })
    t += ARC
  }
  const q = Math.PI / 2
  line(SZ / 2, halfX, 0, 0, 1, 0)
  arc(cx, cz, 0)
  line(SX, cx, halfZ, -1, 0, q)
  arc(-cx, cz, q)
  line(SZ, -halfX, cz, 0, -1, 2 * q)
  arc(-cx, -cz, 2 * q)
  line(SX, -cx, -halfZ, 1, 0, 3 * q)
  arc(cx, -cz, 3 * q)
  line(SZ / 2, halfX, -cz, 0, 1, 0)
}

export const PERIMETER = segments[segments.length - 1].t1

export interface CurvePoint {
  x: number
  z: number
  nx: number
  nz: number
}

export const wrapT = (t: number) => ((t % PERIMETER) + PERIMETER) % PERIMETER

export function curveAt(t: number, d = 0): CurvePoint {
  const w = wrapT(t)
  const s = segments.find((seg) => w <= seg.t1) ?? segments[segments.length - 1]
  if (s.kind === 'line') {
    const nx = Math.cos(s.a0)
    const nz = Math.sin(s.a0)
    const k = w - s.t0
    return { x: s.x + s.dirX * k + nx * d, z: s.z + s.dirZ * k + nz * d, nx, nz }
  }
  const a = s.a0 + (w - s.t0) / REF_R
  const nx = Math.cos(a)
  const nz = Math.sin(a)
  return { x: s.x + nx * (R + d), z: s.z + nz * (R + d), nx, nz }
}

/** Trozos de [t0, t1] sin discontinuidades, con su escala real a distancia d. */
function pieces(t0: number, t1: number, d: number) {
  const out: { a: number; b: number; scale: number }[] = []
  const lap0 = Math.floor(t0 / PERIMETER)
  for (let lap = lap0; lap * PERIMETER < t1; lap++) {
    for (const s of segments) {
      const a = Math.max(t0, s.t0 + lap * PERIMETER)
      const b = Math.min(t1, s.t1 + lap * PERIMETER)
      if (b - a > 1e-6) out.push({ a, b, scale: s.kind === 'line' ? 1 : (R + d) / REF_R })
    }
  }
  return out
}

export function arcLength(t0: number, t1: number, d: number) {
  return pieces(t0, t1, d).reduce((sum, p) => sum + (p.b - p.a) * p.scale, 0)
}

/** Valores de t de puntos equiespaciados `pitch` metros, centrados en el tramo y con margen a cada lado. */
export function distribute(t0: number, t1: number, d: number, pitch: number, margin: number): number[] {
  const parts = pieces(t0, t1, d)
  const total = parts.reduce((sum, p) => sum + (p.b - p.a) * p.scale, 0)
  const n = Math.max(1, Math.floor((total - 2 * margin) / pitch))
  const start = (total - (n - 1) * pitch) / 2
  const out: number[] = []
  let i = 0
  let acc = 0
  for (let k = 0; k < n; k++) {
    const s = start + k * pitch
    while (i < parts.length - 1 && s > acc + (parts[i].b - parts[i].a) * parts[i].scale) {
      acc += (parts[i].b - parts[i].a) * parts[i].scale
      i++
    }
    out.push(parts[i].a + (s - acc) / parts[i].scale)
  }
  return out
}

/** Muestras para barrer un perfil: densas en las esquinas, mínimas en las rectas. */
export function sampleRange(t0: number, t1: number, arcStep = 4.5, lineStep = 60): number[] {
  const out: number[] = []
  for (const p of pieces(t0, t1, refOffset - 1e-3)) {
    const step = p.scale === 1 ? lineStep : arcStep
    const n = Math.max(1, Math.ceil((p.b - p.a) / step))
    for (let i = 0; i < n; i++) out.push(p.a + ((p.b - p.a) * i) / n)
  }
  out.push(t1)
  return out
}

/** Mitad de cada esquina pertenece al lateral y la otra mitad al fondo. */
export const STAND_RANGES = {
  este: [-(SZ + ARC) / 2, (SZ + ARC) / 2],
  sur: [(SZ + ARC) / 2, (SZ + ARC) / 2 + SX + ARC],
  oeste: [(SZ + ARC) / 2 + SX + ARC, (SZ + ARC) / 2 + SX + ARC + SZ + ARC],
  norte: [(SZ + ARC) / 2 + SX + ARC + SZ + ARC, PERIMETER - (SZ + ARC) / 2],
} as const satisfies Record<string, readonly [number, number]>
