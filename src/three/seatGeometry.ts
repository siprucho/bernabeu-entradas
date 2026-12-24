import { BoxGeometry, BufferGeometry, Float32BufferAttribute } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { merge } from './sweep'

/** Butaca mínima (5 caras) para las ~76 000 plazas que se ven a distancia. Mira hacia +z. */
export function farSeatGeometry(): BufferGeometry {
  const pos: number[] = []
  const nor: number[] = []
  const idx: number[] = []
  const quad = (p: number[][], n: number[]) => {
    const b = pos.length / 3
    p.forEach((v) => (pos.push(...v), nor.push(...n)))
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3)
  }
  const w = 0.22
  quad([[-w, 0.44, 0.24], [w, 0.44, 0.24], [w, 0.41, -0.16], [-w, 0.41, -0.16]], [0, 0.98, 0.2]) // asiento
  quad([[-w, 0.3, 0.24], [w, 0.3, 0.24], [w, 0.44, 0.24], [-w, 0.44, 0.24]], [0, 0, 1])
  quad([[-w, 0.4, -0.14], [w, 0.4, -0.14], [w, 0.86, -0.24], [-w, 0.86, -0.24]], [0, 0.3, 0.95]) // respaldo
  quad([[-w, 0.86, -0.24], [w, 0.86, -0.24], [w, 0.86, -0.3], [-w, 0.86, -0.3]], [0, 1, 0])
  quad([[w, 0.3, -0.24], [-w, 0.3, -0.24], [-w, 0.86, -0.3], [w, 0.86, -0.3]], [0, 0, -1])
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3))
  g.setIndex(idx)
  return g
}

/** Butaca moldeada con soporte, para el sector que se está viendo de cerca. */
export function nearSeatGeometry(): BufferGeometry {
  const pan = new RoundedBoxGeometry(0.45, 0.075, 0.44, 2, 0.035)
  pan.rotateX(-0.07)
  pan.translate(0, 0.43, 0.04)
  const back = new RoundedBoxGeometry(0.45, 0.5, 0.06, 2, 0.028)
  back.rotateX(-0.2)
  back.translate(0, 0.66, -0.2)
  const lip = new RoundedBoxGeometry(0.4, 0.09, 0.05, 1, 0.02)
  lip.translate(0, 0.395, 0.25)
  const leg = new BoxGeometry(0.06, 0.42, 0.08)
  leg.translate(0, 0.2, -0.12)
  const strip = (g: BufferGeometry) => {
    const n = g.index ? g.toNonIndexed() : g
    n.deleteAttribute('uv')
    return n
  }
  return merge([pan, back, lip, leg].map(strip))
}
