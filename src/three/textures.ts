import { CanvasTexture, RepeatWrapping, SRGBColorSpace, type Texture } from 'three'

export const DISPLAY_FONT = '"Archivo Variable", "Arial Black", sans-serif'

function canvas(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, srgb = true): CanvasTexture {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  draw(el.getContext('2d')!)
  const t = new CanvasTexture(el)
  t.wrapS = t.wrapT = RepeatWrapping
  if (srgb) t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** Césped con siega y líneas reglamentarias. Cubre 80 x 117 m (el rectángulo BASE). */
export function pitchTexture(scale: number): Texture {
  const W = 80
  const H = 117
  return canvas(W * scale, H * scale, (c) => {
    c.scale(scale, scale)
    c.fillStyle = '#2a6b2c'
    c.fillRect(0, 0, W, H)
    const x0 = (W - 68) / 2
    const y0 = (H - 105) / 2
    const bands = 20
    const bh = 105 / bands
    for (let i = -1; i <= bands; i++) {
      c.fillStyle = i % 2 ? '#2f7a31' : '#3b8c39'
      c.fillRect(0, y0 + i * bh, W, bh)
    }
    for (let i = 0; i < 10; i++) {
      c.fillStyle = i % 2 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.05)'
      c.fillRect(x0 + i * 6.8, 0, 6.8, H)
    }
    const img = c.getImageData(0, 0, c.canvas.width, c.canvas.height)
    for (let i = 0; i < img.data.length; i += 4) {
      const n = (Math.random() - 0.5) * 20
      img.data[i] += n * 0.7
      img.data[i + 1] += n
      img.data[i + 2] += n * 0.5
    }
    c.putImageData(img, 0, 0)

    c.strokeStyle = c.fillStyle = 'rgba(255,255,255,.94)'
    c.lineWidth = 0.14
    const cx = W / 2
    const cy = H / 2
    c.strokeRect(x0, y0, 68, 105)
    c.beginPath()
    c.moveTo(x0, cy)
    c.lineTo(x0 + 68, cy)
    c.stroke()
    const circle = (x: number, y: number, r: number, a = 0, b = Math.PI * 2, fill = false) => {
      c.beginPath()
      c.arc(x, y, r, a, b)
      if (fill) c.fill()
      else c.stroke()
    }
    circle(cx, cy, 9.15)
    circle(cx, cy, 0.22, 0, 7, true)
    for (const s of [1, -1]) {
      const gy = s === 1 ? y0 : y0 + 105
      const box = (w: number, d: number) => c.strokeRect(cx - w / 2, s === 1 ? gy : gy - d, w, d)
      box(40.32, 16.5)
      box(18.32, 5.5)
      circle(cx, gy + s * 11, 0.22, 0, 7, true)
      const a = Math.acos(5.5 / 9.15)
      const mid = s === 1 ? Math.PI / 2 : -Math.PI / 2
      circle(cx, gy + s * 11, 9.15, mid - a, mid + a)
      const start = s === 1 ? 0 : -Math.PI / 2
      circle(x0, gy, 1, start, start + Math.PI / 2)
      circle(x0 + 68, gy, 1, start + Math.PI / 2, start + Math.PI)
    }
  })
}

/** Tira LED que se repite: el marcador 360 y las cintas de los anfiteatros. */
export function ledTexture(items: string[]): Texture {
  return canvas(4096, 128, (c) => {
    c.fillStyle = '#0b2a8a'
    c.fillRect(0, 0, 4096, 128)
    const cell = 4096 / items.length
    items.forEach((raw, i) => {
      const text = raw.toUpperCase()
      c.fillStyle = i % 2 ? '#d9e1f5' : '#12389f'
      c.fillRect(i * cell, 0, cell, 128)
      c.fillStyle = i % 2 ? '#0b2a8a' : '#ffffff'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      let size = 92
      do c.font = `900 ${size}px ${DISPLAY_FONT}`
      while (c.measureText(text).width > cell * 0.9 && (size -= 4) > 20)
      c.fillText(text, (i + 0.5) * cell, 70)
    })
    c.fillStyle = '#d8b45c'
    c.fillRect(0, 0, 4096, 5)
    c.fillRect(0, 123, 4096, 5)
  })
}

/** Interior iluminado que se ve entre las lamas de la fachada. */
export function interiorTexture(): Texture {
  return canvas(1024, 1024, (c) => {
    c.fillStyle = '#0a1a48'
    c.fillRect(0, 0, 1024, 1024)
    const floors = 11
    const fh = 1024 / floors
    for (let f = 0; f < floors; f++) {
      for (let i = 0; i < 24; i++) {
        const r = Math.random()
        c.fillStyle = r < 0.42 ? '#cfe0ff' : r < 0.58 ? '#ffdba0' : r < 0.8 ? '#4d78d8' : '#142a63'
        c.fillRect((i * 1024) / 24 + 3, f * fh + 14, 1024 / 24 - 6, fh - 26)
      }
    }
  })
}

/** Juntas de los paneles metálicos de la cubierta (color y relieve). */
export function roofTexture(): Texture {
  return canvas(512, 512, (c) => {
    c.fillStyle = '#d4dae4'
    c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 8; i++) {
      c.fillStyle = `rgba(${i % 2 ? '255,255,255' : '80,95,130'},${0.05 + Math.random() * 0.1})`
      c.fillRect(i * 64, 0, 64, 512)
      c.fillStyle = 'rgba(52,64,94,.75)'
      c.fillRect(i * 64, 0, 4, 512)
    }
    c.fillStyle = 'rgba(52,64,94,.5)'
    for (let j = 0; j < 4; j++) c.fillRect(0, j * 128, 512, 3)
  })
}

export function roadTexture(): Texture {
  return canvas(256, 256, (c) => {
    c.fillStyle = '#2b3140'
    c.fillRect(0, 0, 256, 256)
    c.fillStyle = '#3f5a3c'
    c.fillRect(60, 0, 10, 256)
    c.fillRect(186, 0, 10, 256)
    c.fillStyle = 'rgba(235,240,255,.75)'
    for (const x of [30, 92, 112, 144, 164, 226]) for (let y = 0; y < 256; y += 64) c.fillRect(x, y, 1.6, 30)
    c.fillRect(127, 0, 2.4, 256)
  })
}

/** Letras formadas por butacas blancas. Devuelve si el asiento (fila, columna) va en blanco. */
export function seatLettering(text: string, columns: number, rows: number) {
  const el = document.createElement('canvas')
  const k = 4
  el.width = columns * k
  el.height = rows * k * 1.63 // las filas están más separadas que las butacas
  const c = el.getContext('2d', { willReadFrequently: true })!
  c.fillStyle = '#fff'
  c.textAlign = 'center'
  c.textBaseline = 'alphabetic'
  const accent = /[ÁÉÍÓÚ]/.test(text)
  c.font = `900 ${el.height * (accent ? 0.92 : 1.02)}px ${DISPLAY_FONT}`
  const w = c.measureText(text).width
  c.setTransform(Math.min(1.6, (el.width * 0.86) / w), 0, 0, 1, el.width / 2, 0)
  c.fillText(text, 0, el.height * (accent ? 0.94 : 0.87))
  const data = c.getImageData(0, 0, el.width, el.height).data
  return (row: number, u: number) => {
    const x = Math.floor(u * el.width)
    const y = Math.floor((1 - (row + 0.5) / rows) * el.height)
    if (x < 0 || x >= el.width) return false
    return data[(y * el.width + x) * 4 + 3] > 120
  }
}
