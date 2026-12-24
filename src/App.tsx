import { AnimatePresence, motion, MotionConfig } from 'framer-motion'
import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { useBooking } from '@/store/useBooking'
import { useScene } from '@/store/useScene'
import { Checkout } from '@/ui/Checkout'
import { CartBar, Header, MatchIntro, Notice, SeatViewHud, Tooltip, ViewControls } from '@/ui/Overlays'
import { SectorPanel } from '@/ui/SectorPanel'
import { StadiumPlan } from '@/ui/StadiumPlan'
import { ZoneChips, ZoneRail } from '@/ui/ZoneRail'

const StadiumScene = lazy(() => import('@/three/StadiumScene'))

function useDesktop() {
  const [on, set] = useState(() => matchMedia('(min-width: 1024px)').matches)
  useEffect(() => {
    const q = matchMedia('(min-width: 1024px)')
    const fn = () => set(q.matches)
    q.addEventListener('change', fn)
    return () => q.removeEventListener('change', fn)
  }, [])
  return on
}

/** Sin WebGL la compra sigue siendo posible: el plano sustituye al modelo 3D. */
function PlanFallback() {
  const inSector = useBooking((s) => s.view === 'sector')
  useEffect(() => useScene.setState({ ready: true, webgl: false }), [])
  return (
    <div className={`flex h-full flex-col items-center justify-start gap-4 p-6 pt-24 lg:justify-center lg:pt-20 ${inSector ? 'lg:pr-[432px]' : 'lg:pl-[376px]'}`}>
      <StadiumPlan interactive className="max-h-[34vh] w-full max-w-md lg:max-h-[60vh]" />
      <p className="max-w-sm text-center text-plata">Este navegador no puede mostrar el estadio en 3D. Elige un sector en el plano.</p>
    </div>
  )
}

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? <PlanFallback /> : this.props.children
  }
}

export function App() {
  const view = useBooking((s) => s.view)
  const sectorId = useBooking((s) => s.sectorId)
  const inCart = useBooking((s) => s.selection.length > 0)
  const loadError = useBooking((s) => s.loadError)
  const ready = useScene((s) => s.ready)
  const webgl = useScene((s) => s.webgl)
  const desktop = useDesktop()

  useEffect(() => void useBooking.getState().init(), [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = useBooking.getState()
      if (e.key !== 'Escape' || s.checkout !== 'closed') return
      if (s.view === 'seat') s.leaveSeat()
      else if (s.view === 'sector') s.setView('stands')
      else if (s.view === 'stands' && (s.stand || s.tier)) s.setZone({ stand: null, tier: null })
      else if (s.view === 'stands') s.setView('exterior')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <MotionConfig reducedMotion="user">
      <main className="relative h-dvh w-screen overflow-hidden select-none">
        <div className="absolute inset-0 touch-none">
          {webgl ? (
            <SceneBoundary>
              <Suspense fallback={null}>
                <StadiumScene />
              </Suspense>
            </SceneBoundary>
          ) : (
            <PlanFallback />
          )}
        </div>

        <div className="pointer-events-none absolute inset-0 z-10">
          <Header />
          <AnimatePresence>
            {view === 'exterior' && ready && <MatchIntro key="intro" />}
            {view === 'stands' && <ZoneRail key="rail" />}
            {view === 'stands' && <ZoneChips key="chips" />}
            {view === 'stands' && inCart && <CartBar key="cart" />}
            {view === 'sector' && sectorId && <SectorPanel key={sectorId} sectorId={sectorId} desktop={desktop} />}
            {view === 'seat' && <SeatViewHud key="hud" />}
          </AnimatePresence>
          {webgl && <ViewControls desktop={desktop} />}
        </div>

        <Notice />
        <Tooltip />
        <Checkout />

        {loadError && (
          <div className="absolute inset-0 z-40 grid place-items-center bg-noche/80 p-6" role="alert">
            <div className="max-w-sm text-center">
              <p className="text-[17px] font-semibold">{loadError}</p>
              <button type="button" className="btn-primario mt-5" onClick={() => void useBooking.getState().init()}>
                Reintentar
              </button>
            </div>
          </div>
        )}

        <AnimatePresence>
          {!ready && (
            <motion.div key="carga" exit={{ opacity: 0 }} transition={{ duration: 0.9 }} className="absolute inset-0 z-20 grid place-items-center bg-noche" role="status">
              <div className="flex flex-col items-center gap-6">
                <svg viewBox="-100 -119 200 238" className="h-32 -rotate-90" fill="none" aria-hidden="true">
                  {[97, 78, 59].map((x, i) => (
                    <motion.rect
                      key={x}
                      x={-x}
                      y={-x - 18}
                      width={x * 2}
                      height={(x + 18) * 2}
                      rx={x * 0.7}
                      stroke={i === 2 ? '#e9b949' : '#b4c0d9'}
                      strokeWidth="3"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 1.4, delay: i * 0.18, ease: 'easeInOut' }}
                    />
                  ))}
                </svg>
                <p className="text-plata">Levantando el estadio</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </MotionConfig>
  )
}
