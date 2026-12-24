import { PerformanceMonitor } from '@react-three/drei'
import { Canvas, useFrame } from '@react-three/fiber'
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ACESFilmicToneMapping, PCFSoftShadowMap } from 'three'
import type { Match } from '@/services/types'
import { useBooking } from '@/store/useBooking'
import { qualityIsForced, useScene } from '@/store/useScene'
import { Atmosphere } from './Atmosphere'
import { Bowl } from './Bowl'
import { CameraRig } from './CameraRig'
import { City } from './City'
import { Facade } from './Facade'
import { Pitch } from './Pitch'
import { Roof } from './Roof'
import { Seats } from './Seats'
import { SectorLayer } from './SectorLayer'
import { StandLabels } from './StandLabels'
import { ledTexture } from './textures'

function World({ match, reducedMotion }: { match: Match | undefined; reducedMotion: boolean }) {
  const night = useScene((s) => s.night)
  const quality = useScene((s) => s.quality)
  const led = useMemo(() => ledTexture(['REAL MADRID', match ? `${match.home} – ${match.away}` : 'ESTADIO', 'SANTIAGO BERNABÉU', match?.competition ?? 'MADRID']), [match])
  const board = useMemo(() => {
    const t = led.clone()
    t.repeat.set(1.5, 1)
    return t
  }, [led])
  useFrame((_, dt) => {
    if (reducedMotion) return
    led.offset.x = (led.offset.x + dt * 0.006) % 1
    board.offset.x = (board.offset.x + dt * 0.01) % 1
  })
  return (
    <>
      <Atmosphere night={night} quality={quality} />
      <Pitch led={board} detail={quality === 'high' ? 24 : 14} night={night} />
      <Bowl led={led} night={night} />
      <Seats />
      <SectorLayer />
      <Facade night={night} />
      <Roof led={led} night={night} />
      <City night={night} animate={!reducedMotion} />
      <StandLabels />
      <CameraRig reducedMotion={reducedMotion} />
      <FirstFrame />
    </>
  )
}

/** Avisa cuando la escena ya se ha pintado para retirar la pantalla de carga. */
function FirstFrame() {
  const n = useRef(0)
  useFrame(() => {
    if (++n.current === 3) useScene.getState().setReady()
  })
  return null
}

export default function StadiumScene() {
  const match = useBooking((s) => s.matches.find((m) => m.id === s.matchId))
  const quality = useScene((s) => s.quality)
  const night = useScene((s) => s.night)
  const [dpr, setDpr] = useState(() => Math.min(window.devicePixelRatio, quality === 'high' ? 2 : 1.6))
  const [reducedMotion] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [fontReady, setFontReady] = useState(false)

  // Los rótulos LED y las letras de la grada se dibujan en canvas: necesitan la tipografía cargada.
  useEffect(() => {
    let alive = true
    void Promise.race([document.fonts.load('900 40px "Archivo Variable"'), new Promise((r) => setTimeout(r, 2500))]).finally(() => alive && setFontReady(true))
    return () => {
      alive = false
    }
  }, [])

  if (!fontReady) return null
  return (
    <Canvas
      shadows={{ type: PCFSoftShadowMap }}
      dpr={dpr}
      camera={{ fov: 36, near: 0.1, far: 2600, position: [-260, 160, 160] }}
      gl={{ antialias: quality === 'low', powerPreference: 'high-performance', toneMapping: ACESFilmicToneMapping, logarithmicDepthBuffer: false }}
      aria-label="Modelo 3D del estadio. Los mismos sectores y asientos se pueden elegir desde los paneles."
      role="img"
    >
      <PerformanceMonitor
        flipflops={3}
        onDecline={() => {
          if (qualityIsForced) return
          if (useScene.getState().quality === 'high') useScene.getState().setQuality('low')
          else setDpr((d) => Math.max(0.8, d * 0.8))
        }}
      >
        <World match={match} reducedMotion={reducedMotion} />
        {quality === 'high' && (
          <EffectComposer multisampling={4}>
            <Bloom mipmapBlur luminanceThreshold={1} intensity={night ? 0.7 : 0.2} radius={0.7} />
            <Vignette offset={0.25} darkness={night ? 0.55 : 0.3} />
            <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
          </EffectComposer>
        )}
      </PerformanceMonitor>
    </Canvas>
  )
}
