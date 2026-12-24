import { describe, expect, it } from 'vitest'
import { TIERS } from '@/venue/config'
import { arcLength, curveAt, PERIMETER, STAND_RANGES } from '@/venue/curve'
import { CAPACITY, SECTORS, seatFromIndex, seatIndex, seatPose } from '@/venue/layout'

describe('perímetro', () => {
  it('orienta los cuatro lados: este +x, sur +z, oeste -x, norte -z', () => {
    const mid = (k: keyof typeof STAND_RANGES) => curveAt((STAND_RANGES[k][0] + STAND_RANGES[k][1]) / 2)
    expect(mid('este')).toMatchObject({ x: 40, z: 0 })
    expect(mid('oeste').x).toBeCloseTo(-40)
    expect(mid('sur').z).toBeCloseTo(58.5)
    expect(mid('norte').z).toBeCloseTo(-58.5)
  })

  it('es continuo y cerrado', () => {
    let prev = curveAt(0, 20)
    for (let t = 0.5; t <= PERIMETER + 0.5; t += 0.5) {
      const p = curveAt(t, 20)
      expect(Math.hypot(p.x - prev.x, p.z - prev.z)).toBeLessThan(0.55)
      prev = p
    }
  })

  it('la longitud crece 2π por metro hacia fuera', () => {
    expect(arcLength(0, PERIMETER, 11) - arcLength(0, PERIMETER, 10)).toBeCloseTo(2 * Math.PI, 5)
  })
})

describe('sectores', () => {
  it('tiene un aforo del orden del estadio real', () => {
    expect(CAPACITY).toBeGreaterThan(70_000)
    expect(CAPACITY).toBeLessThan(86_000)
  })

  it('no repite identificadores ni códigos', () => {
    expect(new Set(SECTORS.map((s) => s.id)).size).toBe(SECTORS.length)
    expect(new Set(SECTORS.map((s) => s.code)).size).toBe(SECTORS.length)
  })

  it('convierte índice <-> fila y asiento sin pérdidas', () => {
    for (const s of SECTORS.filter((_, i) => i % 17 === 0))
      for (let i = 0; i < s.seatCount; i++) {
        const { row, seat } = seatFromIndex(s, i)
        expect(seat).toBeLessThan(s.seatsPerRow[row])
        expect(seatIndex(s, row, seat)).toBe(i)
      }
  })

  it('separa los asientos vecinos al menos el ancho de una butaca, también en las esquinas', () => {
    for (const s of SECTORS) {
      const pitch = TIERS.find((t) => t.id === s.tier)!.seatPitch
      for (const row of [0, s.rows - 1]) {
        const a = seatPose(s, row, 0)
        const b = seatPose(s, row, 1)
        expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(pitch * 0.97)
      }
    }
  })
})
