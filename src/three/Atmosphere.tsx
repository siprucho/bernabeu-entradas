import { Environment, Lightformer } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { BackSide, Color, ShaderMaterial } from 'three'
import { useBooking } from '@/store/useBooking'
import type { Quality } from '@/store/useScene'

const PALETTE = {
  night: { zenith: '#030818', mid: '#0a1840', horizon: '#32487f', fog: '#101c40' },
  day: { zenith: '#3f78bd', mid: '#8bb4de', horizon: '#e3ebf2', fog: '#cfdce9' },
}

export function Atmosphere({ night, quality }: { night: boolean; quality: Quality }) {
  const c = night ? PALETTE.night : PALETTE.day
  const gl = useThree((s) => s.gl)
  const view = useBooking((s) => s.view)

  const sky = useMemo(
    () =>
      new ShaderMaterial({
        side: BackSide,
        depthWrite: false,
        fog: false,
        uniforms: { a: { value: new Color() }, b: { value: new Color() }, c: { value: new Color() } },
        vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: `uniform vec3 a; uniform vec3 b; uniform vec3 c; varying vec3 vP;
          void main(){ float h = normalize(vP).y; vec3 k = mix(c, b, smoothstep(-0.02, 0.16, h)); k = mix(k, a, smoothstep(0.12, 0.62, h));
          gl_FragColor = vec4(k, 1.0); #include <tonemapping_fragment>\n #include <colorspace_fragment>
          }`.replace('vec4(k, 1.0); #include', 'vec4(k, 1.0);\n#include'),
      }),
    [],
  )
  useEffect(() => {
    sky.uniforms.a.value.set(c.zenith)
    sky.uniforms.b.value.set(c.mid)
    sky.uniforms.c.value.set(c.horizon)
  }, [sky, c])

  // La escena es estática: el mapa de sombras solo se recalcula cuando algo cambia.
  useEffect(() => {
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
  }, [gl, night, view, quality])

  const mapSize = quality === 'high' ? 4096 : 1536
  return (
    <>
      <mesh material={sky} renderOrder={-10}>
        <sphereGeometry args={[1900, 32, 20]} />
      </mesh>
      <fog attach="fog" args={[c.fog, 340, 1150]} />
      <hemisphereLight args={night ? ['#a9c1ff', '#26345c', 0.85] : ['#d8e8ff', '#8a8878', 1.25]} />
      <directionalLight
        key={night ? 'night' : 'day'}
        position={night ? [-30, 190, 40] : [-120, 175, 95]}
        intensity={night ? 2.1 : 3.4}
        color={night ? '#eaf1ff' : '#fff1da'}
        castShadow
        shadow-mapSize={[mapSize, mapSize]}
        shadow-bias={-0.0006}
        shadow-normalBias={0.12}
        shadow-camera-left={-135}
        shadow-camera-right={135}
        shadow-camera-top={135}
        shadow-camera-bottom={-135}
        shadow-camera-near={20}
        shadow-camera-far={420}
      />
      {night && <directionalLight position={[80, 60, -50]} intensity={0.5} color="#7fa2ff" />}
      <Environment key={night ? 'n' : 'd'} frames={1} resolution={256} environmentIntensity={night ? 0.65 : 0.85}>
        <color attach="background" args={[night ? '#0b1737' : '#9fb9d6']} />
        <Lightformer form="rect" intensity={night ? 2.2 : 3} color={night ? '#cfdcff' : '#ffffff'} position={[0, 12, 0]} rotation-x={Math.PI / 2} scale={[14, 14, 1]} />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Lightformer
            key={i}
            form="rect"
            intensity={i % 2 ? (night ? 1.6 : 2) : night ? 3 : 2.6}
            color={night ? (i % 3 === 0 ? '#ffd9a0' : '#8fb0ff') : '#ffffff'}
            position={[Math.cos(i * 1.047) * 12, i % 2 ? 1.2 : 4, Math.sin(i * 1.047) * 12]}
            scale={[5, i % 2 ? 1 : 2.6, 1]}
            target={[0, 0, 0]}
          />
        ))}
      </Environment>
    </>
  )
}
