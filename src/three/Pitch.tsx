import { useMemo } from 'react'
import { BoxGeometry, BufferGeometry, CylinderGeometry, Float32BufferAttribute, Shape, ShapeGeometry, type Texture } from 'three'
import { BASE } from '@/venue/config'
import { merge } from './sweep'
import { pitchTexture } from './textures'

function pitchGeometry() {
  const { halfX: x, halfZ: z, radius: r } = BASE
  const s = new Shape()
  s.moveTo(-x + r, -z)
  s.lineTo(x - r, -z)
  s.absarc(x - r, -z + r, r, -Math.PI / 2, 0, false)
  s.lineTo(x, z - r)
  s.absarc(x - r, z - r, r, 0, Math.PI / 2, false)
  s.lineTo(-x + r, z)
  s.absarc(-x + r, z - r, r, Math.PI / 2, Math.PI, false)
  s.lineTo(-x, -z + r)
  s.absarc(-x + r, -z + r, r, Math.PI, Math.PI * 1.5, false)
  const g = new ShapeGeometry(s, 10)
  const p = g.attributes.position
  const uv = g.attributes.uv
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + x) / (2 * x), (p.getY(i) + z) / (2 * z))
  g.rotateX(-Math.PI / 2)
  return g
}

/** Portería mirando a +z con el origen en el centro de la línea de gol. */
function goal() {
  const W = 7.32
  const H = 2.44
  const post = (len: number) => new CylinderGeometry(0.06, 0.06, len, 10)
  const l = post(H).translate(-W / 2, H / 2, 0)
  const r = post(H).translate(W / 2, H / 2, 0)
  const bar = post(W + 0.12).rotateZ(Math.PI / 2).translate(0, H, 0)
  const lines: number[] = []
  const D = 2
  const add = (...v: number[]) => lines.push(...v)
  for (let i = 0; i <= 36; i++) {
    const x = -W / 2 + (W * i) / 36
    add(x, H, 0, x, H, -0.9, x, H, -0.9, x, 0, -D)
  }
  for (let j = 0; j <= 12; j++) {
    const k = j / 12
    const y = H * (1 - k)
    const z = -0.9 - (D - 0.9) * k
    add(-W / 2, y, z, W / 2, y, z, -W / 2, y, z, -W / 2, y, 0, W / 2, y, z, W / 2, y, 0)
  }
  for (let j = 1; j < 5; j++) add(-W / 2, H, (-0.9 * j) / 5, W / 2, H, (-0.9 * j) / 5)
  const net = new BufferGeometry()
  net.setAttribute('position', new Float32BufferAttribute(lines, 3))
  return { frame: merge([l, r, bar]), net }
}

export function Pitch({ led, detail, night }: { led: Texture; detail: number; night: boolean }) {
  const map = useMemo(() => pitchTexture(detail), [detail])
  const geo = useMemo(pitchGeometry, [])
  const g = useMemo(goal, [])
  const benches = useMemo(() => {
    const parts: BufferGeometry[] = []
    for (const z of [-14, 14]) {
      for (let i = 0; i < 12; i++) parts.push(new BoxGeometry(0.55, 0.9, 0.5).translate(-38.4, 0.5, z - 3.6 + i * 0.65))
    }
    return merge(parts)
  }, [])
  return (
    <group>
      <mesh geometry={geo} position-y={0.02} receiveShadow>
        <meshStandardMaterial map={map} roughness={0.95} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s} position={[0, 0.03, s * 52.5]} rotation-y={s > 0 ? Math.PI : 0}>
          <mesh geometry={g.frame} castShadow>
            <meshStandardMaterial color="#ffffff" roughness={0.3} />
          </mesh>
          <lineSegments geometry={g.net}>
            <lineBasicMaterial color="#ffffff" transparent opacity={0.35} />
          </lineSegments>
        </group>
      ))}
      {/* Vallas LED alrededor del campo; la del oeste deja libres los banquillos */}
      {[
        { p: [36.6, 0.5, 0], r: -Math.PI / 2, l: 98 },
        { p: [0, 0.5, 55.6], r: Math.PI, l: 58 },
        { p: [0, 0.5, -55.6], r: 0, l: 58 },
      ].map(({ p, r, l }, i) => (
        <group key={i} position={p as [number, number, number]} rotation-y={r}>
          <mesh position-z={0.14}>
            <planeGeometry args={[l, 0.95]} />
            <meshBasicMaterial map={led} color={night ? '#ffffff' : '#d2d6e0'} toneMapped={false} />
          </mesh>
          <mesh castShadow>
            <boxGeometry args={[l, 0.98, 0.1]} />
            <meshStandardMaterial color="#1a2236" />
          </mesh>
        </group>
      ))}
      <mesh geometry={benches} castShadow>
        <meshStandardMaterial color="#1b3f9c" roughness={0.5} />
      </mesh>
      {[-14, 14].map((z) => (
        <mesh key={z} position={[-39, 1.25, z]}>
          <boxGeometry args={[1.8, 0.08, 9]} />
          <meshPhysicalMaterial color="#cfe0ff" transparent opacity={0.35} roughness={0.1} />
        </mesh>
      ))}
      {[-1, 1].flatMap((x) =>
        [-1, 1].map((z) => (
          <group key={`${x}${z}`} position={[x * 34, 0, z * 52.5]}>
            <mesh position-y={0.75}>
              <cylinderGeometry args={[0.03, 0.03, 1.5, 6]} />
              <meshStandardMaterial color="#fff" />
            </mesh>
            <mesh position={[0.22, 1.3, 0]}>
              <planeGeometry args={[0.44, 0.32]} />
              <meshStandardMaterial color="#d8b45c" side={2} />
            </mesh>
          </group>
        )),
      )}
    </group>
  )
}
