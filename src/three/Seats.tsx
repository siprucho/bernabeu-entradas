import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { BoxGeometry, Color, Group, InstancedMesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, OctahedronGeometry } from 'three'
import { SeatStatus } from '@/services/types'
import { useBooking } from '@/store/useBooking'
import { TIER_BY_ID, TIERS } from '@/venue/config'
import { STAND_RANGES } from '@/venue/curve'
import { getSector, SECTORS, seatFromIndex, seatIndex, seatPose, seatT } from '@/venue/layout'
import type { Sector } from '@/venue/types'
import { SEAT_COLORS } from '@/ui/tokens'
import { farSeatGeometry, nearSeatGeometry } from './seatGeometry'
import { sweep } from './sweep'
import { seatLettering } from './textures'

const helper = new Object3D()

function placeSeat(mesh: InstancedMesh, i: number, s: Sector, row: number, seat: number, scale = 1) {
  const p = seatPose(s, row, seat)
  helper.position.set(p.x, p.y, p.z)
  helper.rotation.set(0, Math.atan2(-p.nx, -p.nz), 0)
  helper.scale.setScalar(scale)
  helper.updateMatrix()
  mesh.setMatrixAt(i, helper.matrix)
}

function buildFarSeats() {
  const geometry = farSeatGeometry()
  const material = new MeshStandardMaterial({ roughness: 0.48, metalness: 0.02 })
  const baja = TIER_BY_ID.baja
  const lettering = {
    este: seatLettering('HALA MADRID', 260, baja.rows),
    oeste: seatLettering('REAL MADRID', 260, baja.rows),
    norte: seatLettering('BERNABÉU', 200, baja.rows),
    sur: seatLettering('MADRID', 200, baja.rows),
  }
  const blue = new Color('#1b3f9c')
  const blueAlt = new Color('#18388c')
  const white = new Color('#eef2fb')
  const champagne = new Color('#a98f58')
  const c = new Color()
  const meshes = new Map<string, InstancedMesh>()
  for (const s of SECTORS) {
    const mesh = new InstancedMesh(geometry, material, s.seatCount)
    const tierIdx = TIERS.findIndex((t) => t.id === s.tier)
    const tier = TIERS[tierIdx]
    const above = TIERS[tierIdx + 1]
    const [a, b] = STAND_RANGES[s.stand]
    let i = 0
    for (let row = 0; row < s.rows; row++) {
      // Las filas que quedan bajo el anfiteatro superior reciben menos luz.
      const under = above ? Math.max(0, tier.d0 + row * tier.rowDepth - (above.d0 - 2)) : 0
      const shade = 1 - Math.min(0.5, under * 0.16)
      for (let seat = 0; seat < s.seatsPerRow[row]; seat++) {
        placeSeat(mesh, i, s, row, seat)
        const letter = s.tier === 'baja' && lettering[s.stand](row, (seatT(s, row, seat) - a) / (b - a))
        c.copy(s.tier === 'vip' ? champagne : letter ? white : (seat * 7 + row * 13) % 5 ? blue : blueAlt)
        mesh.setColorAt(i++, c.multiplyScalar(shade))
      }
    }
    mesh.receiveShadow = true
    mesh.computeBoundingSphere()
    mesh.raycast = () => undefined
    meshes.set(s.id, mesh)
  }
  return meshes
}

export function Seats() {
  const sectorId = useBooking((s) => s.sectorId)
  const hasMap = useBooking((s) => s.seatMap?.sectorId === s.sectorId && s.seatMap !== null)
  const { group, meshes } = useMemo(() => {
    const m = buildFarSeats()
    const g = new Group()
    m.forEach((x) => g.add(x))
    return { group: g, meshes: m }
  }, [])

  useLayoutEffect(() => {
    const mesh = hasMap && sectorId ? meshes.get(sectorId) : undefined
    if (!mesh) return
    mesh.visible = false
    return () => {
      mesh.visible = true
    }
  }, [sectorId, hasMap, meshes])

  return (
    <>
      <primitive object={group} />
      {sectorId && hasMap && <ActiveSeats key={sectorId} sector={getSector(sectorId)} />}
      <SelectionMarkers />
    </>
  )
}

const COLORS = {
  [SeatStatus.Available]: new Color(SEAT_COLORS.available),
  [SeatStatus.Occupied]: new Color(SEAT_COLORS.occupied),
  [SeatStatus.Reserved]: new Color(SEAT_COLORS.reserved),
}
const SELECTED = new Color(SEAT_COLORS.selected).multiplyScalar(1.7)
const HOVER = new Color('#ffe9ae').multiplyScalar(1.25)

/** El color de estado conserva algo de luz propia para distinguirse también en la sombra. */
function statusMaterial() {
  const m = new MeshStandardMaterial({ roughness: 0.4, metalness: 0.02 })
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * 0.34;')
  }
  return m
}

function ActiveSeats({ sector }: { sector: Sector }) {
  const seatMap = useBooking((s) => s.seatMap)
  const selection = useBooking((s) => s.selection)
  const hovered = useBooking((s) => s.hoveredSeat)
  const row = useBooking((s) => s.row)
  const view = useBooking((s) => s.view)

  const mesh = useMemo(() => {
    const m = new InstancedMesh(nearSeatGeometry(), statusMaterial(), sector.seatCount)
    m.castShadow = false
    m.receiveShadow = true
    m.raycast = () => undefined
    return m
  }, [sector])

  useLayoutEffect(() => {
    for (let r = 0, i = 0; r < sector.rows; r++)
      for (let k = 0; k < sector.seatsPerRow[r]; k++, i++) placeSeat(mesh, i, sector, r, k)
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
    return () => {
      mesh.geometry.dispose()
      mesh.dispose()
    }
  }, [mesh, sector])

  useLayoutEffect(() => {
    if (!seatMap || seatMap.sectorId !== sector.id) return
    for (let i = 0; i < sector.seatCount; i++) mesh.setColorAt(i, COLORS[seatMap.statuses[i] as SeatStatus])
    if (hovered?.sectorId === sector.id) {
      const i = seatIndex(sector, hovered.row, hovered.seat)
      if (seatMap.statuses[i] === SeatStatus.Available) mesh.setColorAt(i, HOVER)
    }
    for (const s of selection) if (s.sectorId === sector.id) mesh.setColorAt(seatIndex(sector, s.row, s.seat), SELECTED)
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [mesh, sector, seatMap, selection, hovered])

  const rowStrip = useMemo(() => {
    const t = TIER_BY_ID[sector.tier]
    const d = t.d0 + row * t.rowDepth
    const h = t.h0 + row * t.rowRise
    const m = 0.7
    return sweep([[d - 0.012, h - 0.09], [d - 0.012, h + 0.015], [d + 0.2, h + 0.015]], { t0: sector.t0 + m, t1: sector.t1 - m })
  }, [sector, row])
  useEffect(() => () => rowStrip.dispose(), [rowStrip])


  return (
    <>
      <primitive object={mesh} />
      <mesh geometry={rowStrip}>
        <meshBasicMaterial color={[1.5, 1, 0.26]} />
      </mesh>
      {view === 'sector' && <SeatHitArea sector={sector} />}
    </>
  )
}

const hitGeometry = new BoxGeometry(0.5, 0.95, 0.78).translate(0, 0.48, 0.05)
const hitMaterial = new MeshBasicMaterial({ visible: false })

/** Cajas invisibles, algo mayores que cada butaca, para acertar también con el dedo. */
function SeatHitArea({ sector }: { sector: Sector }) {
  const ref = useRef<InstancedMesh>(null)
  const { hoverSeat, toggleSeat } = useBooking.getState()

  useLayoutEffect(() => {
    const mesh = ref.current!
    for (let r = 0, i = 0; r < sector.rows; r++) for (let k = 0; k < sector.seatsPerRow[r]; k++, i++) placeSeat(mesh, i, sector, r, k)
    mesh.computeBoundingSphere()
    return () => {
      document.body.style.cursor = ''
    }
  }, [sector])

  const seatOf = (e: ThreeEvent<PointerEvent | MouseEvent>) => ({ sectorId: sector.id, ...seatFromIndex(sector, e.instanceId ?? 0) })
  return (
    <instancedMesh
      ref={ref}
      args={[hitGeometry, hitMaterial, sector.seatCount]}
      dispose={null}
      onPointerMove={(e) => {
        e.stopPropagation()
        document.body.style.cursor = 'pointer'
        if (e.pointerType === 'mouse') hoverSeat(seatOf(e))
      }}
      onPointerOut={() => {
        document.body.style.cursor = ''
        hoverSeat(null)
      }}
      onClick={(e) => {
        e.stopPropagation()
        if (e.delta < 8) toggleSeat(seatOf(e))
      }}
    />
  )
}

const markerGeometry = new OctahedronGeometry(0.17)
markerGeometry.scale(1, 1.5, 1)

function SelectionMarkers() {
  const selection = useBooking((s) => s.selection)
  const view = useBooking((s) => s.view)
  const group = useRef<Group>(null)
  useFrame(({ clock }) => {
    group.current?.children.forEach((m, i) => {
      m.rotation.y = clock.elapsedTime * 1.4
      m.position.y = m.userData.y + Math.sin(clock.elapsedTime * 2.4 + i * 0.5) * 0.07
    })
  })
  if (view === 'seat' || view === 'exterior') return null
  const scale = view === 'stands' ? 7 : 1
  return (
    <group ref={group}>
      {selection.map((s) => {
        const p = seatPose(getSector(s.sectorId), s.row, s.seat)
        const y = p.y + (view === 'stands' ? 4 : 1.35)
        return (
          <mesh key={`${s.sectorId}/${s.row}/${s.seat}`} geometry={markerGeometry} position={[p.x, y, p.z]} scale={scale} userData={{ y }}>
            <meshBasicMaterial color={[1.7, 1.1, 0.24]} />
          </mesh>
        )
      })}
    </group>
  )
}
