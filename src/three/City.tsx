import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { BoxGeometry, Color, IcosahedronGeometry, InstancedMesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, SphereGeometry } from 'three'
import { roadTexture } from './textures'

const AVENUE_X = -178
const AVENUE_W = 64

const rand = (() => {
  let s = 7
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
})()

/** Edificios con ventanas calculadas en el shader a partir de la posición, sin texturas. */
function windowMaterial(night: { value: number }) {
  const m = new MeshLambertMaterial()
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = night
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz; vWN = normal;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN; uniform float uNight;\nfloat h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }')
      .replace(
        '#include <emissivemap_fragment>',
        `float along = abs(vWN.x) > 0.5 ? vW.z : vW.x;
         vec2 g = vec2(along / 3.2, vW.y / 3.4);
         vec2 id = floor(g); vec2 f = fract(g);
         float mask = step(0.22, f.x) * step(f.x, 0.78) * step(0.3, f.y) * step(f.y, 0.82) * step(abs(vWN.y), 0.5);
         float lod = clamp(1.4 - max(fwidth(g.x), fwidth(g.y)) * 1.6, 0.0, 1.0);
         float r = h21(id + floor(vW.xz / 40.0) * 3.1);
         float lit = mix(0.08, mask * step(0.7, r), lod);
         vec3 tone = mix(vec3(1.0, 0.74, 0.42), vec3(0.8, 0.88, 1.0), step(0.9, r));
         totalEmissiveRadiance += tone * lit * uNight * 0.8;
         diffuseColor.rgb *= 1.0 - mask * lod * 0.35 * (1.0 - uNight);`,
      )
  }
  return m
}

function buildBuildings(material: MeshLambertMaterial) {
  const boxes: { x: number; z: number; w: number; d: number; h: number }[] = []
  const cell = 74
  for (let gx = -9; gx <= 9; gx++)
    for (let gz = -9; gz <= 9; gz++) {
      const cx = gx * cell + 8
      const cz = gz * cell
      if (Math.abs(cx) < 150 && Math.abs(cz) < 175) continue
      if (Math.abs(cx - AVENUE_X) < AVENUE_W / 2 + 34) continue
      if (Math.hypot(cx, cz) > 660) continue
      const base = 17 + rand() * 12
      for (const [ox, oz, w, d] of [
        [-15, -15, 26, 26],
        [15, -15, 26, 26],
        [-15, 15, 26, 26],
        [15, 15, 26, 26],
      ]) {
        if (rand() < 0.07) continue
        const tower = rand() < 0.035 ? 34 : 0
        boxes.push({ x: cx + ox, z: cz + oz, w: w + rand() * 4, d: d + rand() * 4, h: base + rand() * 7 + tower })
      }
    }
  // Las cuatro torres del norte de la Castellana
  ;[-250, -205, -262, -212].forEach((x, i) => boxes.push({ x, z: -560 - i * 48, w: 32, d: 32, h: 190 + (i % 3) * 13 }))
  const mesh = new InstancedMesh(new BoxGeometry(1, 1, 1).translate(0, 0.5, 0), material, boxes.length)
  const o = new Object3D()
  const c = new Color()
  boxes.forEach((b, i) => {
    o.position.set(b.x, 0, b.z)
    o.scale.set(b.w, b.h, b.d)
    o.updateMatrix()
    mesh.setMatrixAt(i, o.matrix)
    mesh.setColorAt(i, c.setHSL(0.06 + rand() * 0.04, 0.12 + rand() * 0.16, 0.5 + rand() * 0.16))
  })
  mesh.computeBoundingSphere()
  return mesh
}

function scatter(mesh: InstancedMesh, place: (i: number, o: Object3D) => void) {
  const o = new Object3D()
  for (let i = 0; i < mesh.count; i++) {
    o.scale.setScalar(1)
    place(i, o)
    o.updateMatrix()
    mesh.setMatrixAt(i, o.matrix)
  }
  mesh.computeBoundingSphere()
  return mesh
}

export function City({ night, animate }: { night: boolean; animate: boolean }) {
  const nightUniform = useMemo(() => ({ value: 1 }), [])
  const parts = useMemo(() => {
    const buildings = windowMaterial(nightUniform)
    const leaves = new MeshLambertMaterial()
    const lamp = new MeshBasicMaterial({ color: new Color(2.4, 1.7, 0.9) })
    const lanes = [-1, 1]
    return {
      buildings,
      leaves,
      lampMat: lamp,
      buildingMesh: buildBuildings(buildings),
      trees: scatter(new InstancedMesh(new IcosahedronGeometry(3.4, 1), leaves, 340), (i, o) => {
        if (i < 220) o.position.set(AVENUE_X + lanes[i % 2] * (i % 4 < 2 ? 15.5 : 35), 5, -620 + Math.floor(i / 4) * 22.5)
        else {
          const a = ((i - 220) / 120) * Math.PI * 2
          o.position.set(Math.cos(a) * 141, 4.5, Math.sin(a) * 160)
          if (Math.abs(o.position.x) < 128 && Math.abs(o.position.z) < 145) o.position.z *= 1.05
        }
        o.scale.setScalar(0.75 + rand() * 0.5)
      }),
      lamps: scatter(new InstancedMesh(new SphereGeometry(0.75, 6, 5), lamp, 200), (i, o) => {
        if (i < 120) o.position.set(AVENUE_X + lanes[i % 2] * 30, 10, -620 + Math.floor(i / 2) * 21)
        else {
          const a = ((i - 120) / 80) * Math.PI * 2
          o.position.set(Math.cos(a) * 131, 8, Math.sin(a) * 151)
        }
      }),
      road: (() => {
        const t = roadTexture()
        t.repeat.set(1, 22)
        return t
      })(),
    }
  }, [nightUniform])

  useEffect(() => {
    nightUniform.value = night ? 1 : 0
    parts.buildings.color.set(night ? '#46558a' : '#ffffff')
    parts.leaves.color.set(night ? '#0f2418' : '#4d7a45')
  }, [night, parts, nightUniform])

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.15}>
        <circleGeometry args={[1500, 48]} />
        <meshLambertMaterial color={night ? '#16203f' : '#a3a49d'} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[AVENUE_X, 0, 0]}>
        <planeGeometry args={[AVENUE_W, 1400]} />
        <meshLambertMaterial map={parts.road} color={night ? '#4a5575' : '#ffffff'} />
      </mesh>
      <primitive object={parts.buildingMesh} />
      <primitive object={parts.trees} />
      <primitive object={parts.lamps} visible={night} />
      {night && <Traffic animate={animate} />}
    </group>
  )
}

function Traffic({ animate }: { animate: boolean }) {
  const ref = useRef<InstancedMesh>(null)
  const cars = useMemo(() => {
    const lanes = [-22, -10, -4.5, 4.5, 10, 22]
    return Array.from({ length: 110 }, (_, i) => ({ x: AVENUE_X + lanes[i % 6], dir: i % 6 < 3 ? 1 : -1, z: rand() * 1300 - 650, v: 9 + rand() * 7 }))
  }, [])
  useEffect(() => {
    const white = new Color(2.6, 2.5, 2.2)
    const red = new Color(2.2, 0.22, 0.12)
    cars.forEach((c, i) => ref.current?.setColorAt(i, c.dir > 0 ? white : red))
    if (ref.current?.instanceColor) ref.current.instanceColor.needsUpdate = true
  }, [cars])
  const o = useMemo(() => new Object3D(), [])
  const placed = useRef(false)
  useFrame((_, dt) => {
    if (!ref.current || (!animate && placed.current)) return
    cars.forEach((c, i) => {
      if (animate) c.z = ((c.z + c.dir * c.v * dt + 650 + 1300) % 1300) - 650
      o.position.set(c.x, 0.9, c.z)
      o.updateMatrix()
      ref.current!.setMatrixAt(i, o.matrix)
    })
    ref.current.instanceMatrix.needsUpdate = true
    placed.current = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, cars.length]} frustumCulled={false}>
      <boxGeometry args={[1.7, 0.6, 2.8]} />
      <meshBasicMaterial />
    </instancedMesh>
  )
}
