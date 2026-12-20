import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { useTranslation } from 'react-i18next'
import { findFloorEntry } from '../../../catalog/floor'
import { snapRect, type SnapGuide } from '../../../domain/layout'
import { findRoomProblems, floorItemBounds, roomSegments, type Point } from '../../../domain/room'
import {
  beginGesture,
  cancelGesture,
  clearSelection,
  endGesture,
  openWall,
  select,
  setActiveWall,
  toggleSelection,
  useEditorStore,
} from '../../../state/editorStore'
import { addFloorItem, moveFloorItems } from '../../../state/roomCommands'
import { PALETTE } from '../canvas/colors'
import { CATALOG_DRAG_TYPE, isTyping } from '../canvas/dom'
import { CreateRoomPanel } from './CreateRoomPanel'
import { RoomPlan } from './RoomPlan'
import {
  fitRoom,
  panRoomBy,
  roomViewBounds,
  setRoomContainerSize,
  toPlan,
  toScreen,
  useRoomViewStore,
  zoomRoomBy,
} from './roomViewport'

const DRAG_THRESHOLD_PX = 3
const SNAP_DISTANCE_PX = 8
const DOUBLE_CLICK_MS = 400

type Mode =
  | { type: 'idle' }
  | { type: 'pan'; lastX: number; lastY: number; moved: boolean; clearOnClick: boolean }
  | {
      type: 'move'
      itemId: string
      startPx: Point
      startPlan: Point
      starts: Map<string, Point>
      moved: boolean
      additive: boolean
    }

export function RoomCanvas() {
  const { t } = useTranslation()
  const containerRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const mode = useRef<Mode>({ type: 'idle' })
  const space = useRef(false)
  // Pointer capture sends dblclick to the svg, so double-clicks on walls are detected here.
  const lastWallClick = useRef<{ id: string; time: number } | null>(null)
  const [guides, setGuides] = useState<SnapGuide[]>([])
  const [panning, setPanning] = useState(false)

  const project = useEditorStore((s) => s.project)
  const selectionList = useEditorStore((s) => s.selection)
  const activeWallId = useEditorStore((s) => s.activeWallId)
  const { viewport, container, autoFit } = useRoomViewStore()
  const room = project?.room

  const selection = useMemo(() => new Set(selectionList), [selectionList])
  const problems = useMemo(
    () => (project ? findRoomProblems(project) : { collisions: [], outside: [] }),
    [project],
  )
  const hasRoom = room !== undefined
  const colliding = useMemo(() => new Set(problems.collisions.flat()), [problems])
  const outside = useMemo(() => new Set(problems.outside), [problems])

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setRoomContainerSize(entry.contentRect)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [hasRoom])

  const bounds = room ? roomViewBounds(room) : null
  const bx = bounds?.x
  const by = bounds?.y
  const bw = bounds?.w
  const bh = bounds?.h
  useEffect(() => {
    if (!autoFit || bx === undefined || by === undefined || !bw || !bh) return
    fitRoom({ x: bx, y: by, w: bw, h: bh })
  }, [autoFit, bx, by, bw, bh, container.width, container.height])

  useEffect(() => {
    const el = svgRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const box = el.getBoundingClientRect()
      if (e.ctrlKey || e.metaKey) {
        zoomRoomBy(Math.exp(-e.deltaY * 0.0025), {
          x: e.clientX - box.left,
          y: e.clientY - box.top,
        })
      } else {
        panRoomBy(-e.deltaX, -e.deltaY)
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [hasRoom])

  const cancel = useCallback(() => {
    if (mode.current.type === 'move') cancelGesture()
    mode.current = { type: 'idle' }
    setGuides([])
    setPanning(false)
  }, [])

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !isTyping(e.target)) {
        space.current = true
        e.preventDefault()
      }
      if (e.key === 'Escape') cancel()
    }
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space') space.current = false
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [cancel])

  const local = (e: { clientX: number; clientY: number }): Point => {
    const box = svgRef.current?.getBoundingClientRect()
    return { x: e.clientX - (box?.left ?? 0), y: e.clientY - (box?.top ?? 0) }
  }

  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!room) return
    const p = local(e)
    e.currentTarget.setPointerCapture(e.pointerId)
    const target = e.target as Element
    const floorId = target.closest('[data-floor-id]')?.getAttribute('data-floor-id')
    const wallId = target.closest('[data-wall-id]')?.getAttribute('data-wall-id')

    if (e.button === 1 || (e.button === 0 && space.current)) {
      mode.current = { type: 'pan', lastX: p.x, lastY: p.y, moved: false, clearOnClick: false }
      setPanning(true)
      e.preventDefault()
      return
    }
    if (e.button !== 0) return

    if (floorId) {
      const additive = e.shiftKey || e.metaKey || e.ctrlKey
      const { selection: current } = useEditorStore.getState()
      if (additive) toggleSelection(floorId)
      else if (!current.includes(floorId)) select([floorId])
      const ids = new Set(useEditorStore.getState().selection)
      const starts = new Map(
        room.items
          .filter((it) => ids.has(it.id) && !it.locked)
          .map((it) => [it.id, { x: it.x, y: it.y }]),
      )
      mode.current = {
        type: 'move',
        itemId: floorId,
        startPx: p,
        startPlan: toPlan(viewport, p.x, p.y),
        starts,
        moved: false,
        additive,
      }
      return
    }
    if (wallId) {
      const last = lastWallClick.current
      if (last && last.id === wallId && e.timeStamp - last.time < DOUBLE_CLICK_MS) {
        lastWallClick.current = null
        openWall(wallId)
        return
      }
      lastWallClick.current = { id: wallId, time: e.timeStamp }
      setActiveWall(wallId)
      clearSelection()
      return
    }
    // Empty space: drag to pan, click to clear the selection.
    mode.current = { type: 'pan', lastX: p.x, lastY: p.y, moved: false, clearOnClick: true }
  }

  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const m = mode.current
    if (m.type === 'idle' || !room || !project) return
    const p = local(e)
    if (m.type === 'pan') {
      if (!m.moved && Math.hypot(p.x - m.lastX, p.y - m.lastY) < DRAG_THRESHOLD_PX) return
      if (!m.moved) setPanning(true)
      m.moved = true
      panRoomBy(p.x - m.lastX, p.y - m.lastY)
      m.lastX = p.x
      m.lastY = p.y
      return
    }
    if (!m.moved) {
      if (Math.hypot(p.x - m.startPx.x, p.y - m.startPx.y) < DRAG_THRESHOLD_PX) return
      if (m.starts.size === 0) return
      m.moved = true
      beginGesture()
    }
    const now = toPlan(viewport, p.x, p.y)
    let dx = now.x - m.startPlan.x
    let dy = now.y - m.startPlan.y
    const lead = room.items.find((it) => it.id === m.itemId)
    const leadStart = m.starts.get(m.itemId)
    const nextGuides: SnapGuide[] = []
    if (lead && leadStart && project.settings.snap && !e.altKey) {
      const moving = floorItemBounds({ ...lead, x: leadStart.x + dx, y: leadStart.y + dy })
      const targets = [
        ...roomSegments(room).map((seg) => ({
          x: Math.min(seg.a.x, seg.b.x),
          y: Math.min(seg.a.y, seg.b.y),
          w: Math.abs(seg.b.x - seg.a.x),
          h: Math.abs(seg.b.y - seg.a.y),
        })),
        ...room.items.filter((it) => !m.starts.has(it.id)).map(floorItemBounds),
      ]
      const snap = snapRect(moving, targets, SNAP_DISTANCE_PX / viewport.scale)
      dx += snap.dx
      dy += snap.dy
      nextGuides.push(...snap.guides)
      if (snap.dx === 0) dx = roundGrid(leadStart.x + dx, project.settings.gridCm) - leadStart.x
      if (snap.dy === 0) dy = roundGrid(leadStart.y + dy, project.settings.gridCm) - leadStart.y
    }
    setGuides(nextGuides)
    moveFloorItems(new Map([...m.starts].map(([id, s]) => [id, { x: s.x + dx, y: s.y + dy }])), {
      transient: true,
    })
  }

  const onPointerUp = () => {
    const m = mode.current
    if (m.type === 'move') {
      if (m.moved) endGesture()
      else if (!m.additive) select([m.itemId])
    } else if (m.type === 'pan' && !m.moved && m.clearOnClick) {
      clearSelection()
    }
    mode.current = { type: 'idle' }
    setGuides([])
    setPanning(false)
  }

  const onDragOver = (e: DragEvent) => {
    if (room && e.dataTransfer.types.includes(CATALOG_DRAG_TYPE)) {
      e.preventDefault()
      e.dataTransfer.dropEffect = 'copy'
    }
  }

  const onDrop = (e: DragEvent) => {
    const entry = findFloorEntry(e.dataTransfer.getData(CATALOG_DRAG_TYPE))
    if (!entry || !room) return
    e.preventDefault()
    const p = local(e)
    addFloorItem(entry, t(`catalog.${entry.id}`), toPlan(viewport, p.x, p.y))
  }

  if (!project) return null
  if (!room) {
    return (
      <div className="flex h-full items-center justify-center overflow-y-auto p-6">
        <CreateRoomPanel wall={project.walls[0]!} />
      </div>
    )
  }

  const gridStep = [10, 50, 100, 500].map((cm) => cm * viewport.scale).find((px) => px >= 14) ?? 14
  const span = roomViewBounds(room)
  const topLeft = toScreen(viewport, { x: span.x - 40, y: span.y - 40 })
  const bottomRight = toScreen(viewport, { x: span.x + span.w + 40, y: span.y + span.h + 40 })

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full overflow-hidden"
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      <svg
        ref={svgRef}
        width={container.width}
        height={container.height}
        className="absolute inset-0 touch-none select-none"
        style={{ cursor: panning ? 'grabbing' : undefined }}
        role="application"
        aria-label={t('room.canvasLabel')}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={cancel}
      >
        <defs>
          <pattern
            id="room-grid"
            width={gridStep}
            height={gridStep}
            patternUnits="userSpaceOnUse"
            x={viewport.ox}
            y={viewport.oy}
          >
            <circle cx={1} cy={1} r={0.9} fill="#cbd5e1" />
          </pattern>
          <pattern
            id="collision-hatch"
            width={6}
            height={6}
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width={6} height={6} fill={PALETTE.collision} fillOpacity={0.12} />
            <line
              x1={0}
              y1={0}
              x2={0}
              y2={6}
              stroke={PALETTE.collision}
              strokeWidth={2}
              strokeOpacity={0.5}
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#room-grid)" />
        <RoomPlan
          project={{ ...project, room }}
          viewport={viewport}
          selection={selection}
          activeWallId={activeWallId}
          colliding={colliding}
          outside={outside}
          showDimensions={project.settings.showDimensions}
          unit={project.settings.unit}
        />
        {guides.map((g, i) => {
          const at = toScreen(viewport, { x: g.value, y: g.value })
          return g.axis === 'x' ? (
            <line
              key={i}
              x1={at.x}
              x2={at.x}
              y1={topLeft.y}
              y2={bottomRight.y}
              stroke={PALETTE.guide}
              strokeDasharray="4 3"
              pointerEvents="none"
            />
          ) : (
            <line
              key={i}
              x1={topLeft.x}
              x2={bottomRight.x}
              y1={at.y}
              y2={at.y}
              stroke={PALETTE.guide}
              strokeDasharray="4 3"
              pointerEvents="none"
            />
          )
        })}
      </svg>
      <p className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 rounded-md bg-white/85 px-2 py-1 text-[11px] text-slate-500 shadow-sm">
        {t('room.canvasHint')}
      </p>
    </div>
  )
}

function roundGrid(value: number, grid: number): number {
  return grid > 0 ? Math.round(value / grid) * grid : value
}
