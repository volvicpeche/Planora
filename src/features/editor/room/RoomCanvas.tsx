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
import { findCatalogEntry } from '../../../catalog/builtin'
import { STRUCTURE_DRAG_TYPE, findFloorEntry, findStructureEntry } from '../../../catalog/floor'
import { snapRect, type SnapGuide } from '../../../domain/layout'
import {
  boundsOfPoints,
  findRoomProblems,
  floorItemBounds,
  nearestWall,
  partitionCorners,
  roomSegments,
  type Point,
} from '../../../domain/room'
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
import {
  addFloorItem,
  addOpening,
  addPartition,
  moveFloorItems,
  movePartitions,
  slideWallItems,
  updatePartition,
} from '../../../state/roomCommands'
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
const ANGLE_SNAP_RAD = (4 * Math.PI) / 180

type PartEnds = { x1: number; y1: number; x2: number; y2: number }

type Mode =
  | { type: 'idle' }
  | { type: 'pan'; lastX: number; lastY: number; moved: boolean; clearOnClick: boolean }
  | {
      /** Floor objects and partitions moved together. */
      type: 'move'
      leadId: string
      startPx: Point
      startPlan: Point
      items: Map<string, Point>
      parts: Map<string, PartEnds>
      moved: boolean
      additive: boolean
    }
  | {
      /** A wall item (door, cabinet…) sliding along its wall. */
      type: 'slide'
      itemId: string
      wallIndex: number
      startPx: Point
      startAlong: number
      startX: number
      moved: boolean
    }
  | { type: 'partEnd'; partId: string; end: '1' | '2'; moved: boolean }

/** Bounding box of a partition's outline. */
function partBox(p: PartEnds & { thickness: number }) {
  return boundsOfPoints(partitionCorners(p))
}

/** Snaps a value to the closest candidate within `threshold`. */
function snapTo(value: number, candidates: number[], threshold: number) {
  let best: number | null = null
  let dist = threshold
  for (const c of candidates) {
    const d = Math.abs(c - value)
    if (d <= dist) {
      dist = d
      best = c
    }
  }
  return best
}

export function RoomCanvas() {
  const { t } = useTranslation()
  const containerRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const mode = useRef<Mode>({ type: 'idle' })
  const space = useRef(false)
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
    if (mode.current.type !== 'idle' && mode.current.type !== 'pan') cancelGesture()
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
    if (!room || !project) return
    const p = local(e)
    e.currentTarget.setPointerCapture(e.pointerId)
    const target = e.target as Element
    const attr = (name: string) => target.closest(`[${name}]`)?.getAttribute(name) ?? null
    const endHandle = attr('data-partition-end') as '1' | '2' | null
    const partId = attr('data-partition-id')
    const floorId = attr('data-floor-id')
    const wallItemId = attr('data-wall-item-id')
    const wallId = attr('data-wall-id')

    if (e.button === 1 || (e.button === 0 && space.current)) {
      mode.current = { type: 'pan', lastX: p.x, lastY: p.y, moved: false, clearOnClick: false }
      setPanning(true)
      e.preventDefault()
      return
    }
    if (e.button !== 0) return

    if (endHandle && partId) {
      mode.current = { type: 'partEnd', partId, end: endHandle, moved: false }
      return
    }

    const pickId = floorId ?? partId
    if (pickId) {
      const additive = e.shiftKey || e.metaKey || e.ctrlKey
      const { selection: current } = useEditorStore.getState()
      if (additive) toggleSelection(pickId)
      else if (!current.includes(pickId)) select([pickId])
      const ids = new Set(useEditorStore.getState().selection)
      mode.current = {
        type: 'move',
        leadId: pickId,
        startPx: p,
        startPlan: toPlan(viewport, p.x, p.y),
        items: new Map(
          room.items
            .filter((it) => ids.has(it.id) && !it.locked)
            .map((it) => [it.id, { x: it.x, y: it.y }]),
        ),
        parts: new Map(
          room.partitions
            .filter((pt) => ids.has(pt.id) && !pt.locked)
            .map((pt) => [pt.id, { x1: pt.x1, y1: pt.y1, x2: pt.x2, y2: pt.y2 }]),
        ),
        moved: false,
        additive,
      }
      return
    }

    if (wallItemId && wallId) {
      if (isDoubleClick(wallId, e.timeStamp)) {
        openWall(wallId)
        return
      }
      const wallIndex = project.walls.findIndex((w) => w.id === wallId)
      const item = project.walls[wallIndex]?.items.find((it) => it.id === wallItemId)
      const seg = roomSegments(room)[wallIndex]
      setActiveWall(wallId)
      select([wallItemId])
      if (!item || !seg || item.locked) return
      const at = toPlan(viewport, p.x, p.y)
      mode.current = {
        type: 'slide',
        itemId: item.id,
        wallIndex,
        startPx: p,
        startAlong: (at.x - seg.a.x) * seg.dir.x + (at.y - seg.a.y) * seg.dir.y,
        startX: item.x,
        moved: false,
      }
      return
    }

    if (wallId) {
      if (isDoubleClick(wallId, e.timeStamp)) {
        openWall(wallId)
        return
      }
      setActiveWall(wallId)
      clearSelection()
      return
    }
    // Empty space: drag to pan, click to clear the selection.
    mode.current = { type: 'pan', lastX: p.x, lastY: p.y, moved: false, clearOnClick: true }
  }

  /** Pointer capture sends dblclick to the svg, so double-clicks on walls are detected here. */
  const isDoubleClick = (wallId: string, time: number) => {
    const last = lastWallClick.current
    if (last && last.id === wallId && time - last.time < DOUBLE_CLICK_MS) {
      lastWallClick.current = null
      return true
    }
    lastWallClick.current = { id: wallId, time }
    return false
  }

  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const m = mode.current
    if (m.type === 'idle' || !room || !project) return
    const p = local(e)
    const snapOn = project.settings.snap && !e.altKey
    const threshold = SNAP_DISTANCE_PX / viewport.scale
    const grid = project.settings.gridCm

    if (m.type === 'pan') {
      if (!m.moved && Math.hypot(p.x - m.lastX, p.y - m.lastY) < DRAG_THRESHOLD_PX) return
      if (!m.moved) setPanning(true)
      m.moved = true
      panRoomBy(p.x - m.lastX, p.y - m.lastY)
      m.lastX = p.x
      m.lastY = p.y
      return
    }

    if (m.type === 'partEnd') {
      const part = room.partitions.find((pt) => pt.id === m.partId)
      if (!part) return
      if (!m.moved) {
        m.moved = true
        beginGesture()
      }
      const at = toPlan(viewport, p.x, p.y)
      const other = m.end === '1' ? { x: part.x2, y: part.y2 } : { x: part.x1, y: part.y1 }
      let x = at.x
      let y = at.y
      const nextGuides: SnapGuide[] = []
      if (snapOn) {
        // Wall faces and the ends of other partitions, then straight lines.
        const segs = roomSegments(room)
        const others = room.partitions.filter((pt) => pt.id !== part.id)
        const xs = [
          ...segs.filter((sg) => Math.abs(sg.a.x - sg.b.x) < 0.01).map((sg) => sg.a.x),
          ...others.flatMap((pt) => [pt.x1, pt.x2]),
          other.x,
        ]
        const ys = [
          ...segs.filter((sg) => Math.abs(sg.a.y - sg.b.y) < 0.01).map((sg) => sg.a.y),
          ...others.flatMap((pt) => [pt.y1, pt.y2]),
          other.y,
        ]
        const sx = snapTo(x, xs, threshold)
        const sy = snapTo(y, ys, threshold)
        if (sx !== null) {
          x = sx
          nextGuides.push({ axis: 'x', value: sx })
        } else x = roundGrid(x, grid)
        if (sy !== null) {
          y = sy
          nextGuides.push({ axis: 'y', value: sy })
        } else y = roundGrid(y, grid)
        // Without a wall to snap to, keep the partition straight or at 45°.
        if (sx === null || sy === null) {
          const len = Math.hypot(x - other.x, y - other.y)
          const angle = Math.atan2(y - other.y, x - other.x)
          const step = Math.PI / 4
          const snapped = Math.round(angle / step) * step
          if (len > 0 && Math.abs(snapped - angle) < ANGLE_SNAP_RAD) {
            x = other.x + Math.cos(snapped) * len
            y = other.y + Math.sin(snapped) * len
          }
        }
      }
      setGuides(nextGuides)
      updatePartition(part.id, m.end === '1' ? { x1: x, y1: y } : { x2: x, y2: y }, {
        transient: true,
      })
      return
    }

    if (m.type === 'slide') {
      if (!m.moved) {
        if (Math.hypot(p.x - m.startPx.x, p.y - m.startPx.y) < DRAG_THRESHOLD_PX) return
        m.moved = true
        beginGesture()
      }
      const seg = roomSegments(room)[m.wallIndex]
      if (!seg) return
      const at = toPlan(viewport, p.x, p.y)
      const along = (at.x - seg.a.x) * seg.dir.x + (at.y - seg.a.y) * seg.dir.y
      let x = m.startX + along - m.startAlong
      if (snapOn) x = roundGrid(x, grid)
      slideWallItems(new Map([[m.itemId, x]]), { transient: true })
      return
    }

    if (!m.moved) {
      if (Math.hypot(p.x - m.startPx.x, p.y - m.startPx.y) < DRAG_THRESHOLD_PX) return
      if (m.items.size + m.parts.size === 0) return
      m.moved = true
      beginGesture()
    }
    const now = toPlan(viewport, p.x, p.y)
    let dx = now.x - m.startPlan.x
    let dy = now.y - m.startPlan.y
    const nextGuides: SnapGuide[] = []
    const leadItem = room.items.find((it) => it.id === m.leadId)
    const leadPart = room.partitions.find((pt) => pt.id === m.leadId)
    const itemStart = m.items.get(m.leadId)
    const partStart = m.parts.get(m.leadId)
    const moving =
      leadItem && itemStart
        ? floorItemBounds({ ...leadItem, x: itemStart.x + dx, y: itemStart.y + dy })
        : leadPart && partStart
          ? partBox({
              thickness: leadPart.thickness,
              x1: partStart.x1 + dx,
              y1: partStart.y1 + dy,
              x2: partStart.x2 + dx,
              y2: partStart.y2 + dy,
            })
          : null
    if (moving && snapOn) {
      const targets = [
        ...roomSegments(room).map((seg) => ({
          x: Math.min(seg.a.x, seg.b.x),
          y: Math.min(seg.a.y, seg.b.y),
          w: Math.abs(seg.b.x - seg.a.x),
          h: Math.abs(seg.b.y - seg.a.y),
        })),
        ...room.items.filter((it) => !m.items.has(it.id)).map(floorItemBounds),
        ...room.partitions.filter((pt) => !m.parts.has(pt.id)).map(partBox),
      ]
      const snap = snapRect(moving, targets, threshold)
      dx += snap.dx
      dy += snap.dy
      nextGuides.push(...snap.guides)
      if (snap.dx === 0) dx = roundGrid(moving.x + dx, grid) - moving.x
      if (snap.dy === 0) dy = roundGrid(moving.y + dy, grid) - moving.y
    }
    setGuides(nextGuides)
    moveFloorItems(new Map([...m.items].map(([id, s]) => [id, { x: s.x + dx, y: s.y + dy }])), {
      transient: true,
    })
    movePartitions(
      new Map(
        [...m.parts].map(([id, s]) => [
          id,
          { x1: s.x1 + dx, y1: s.y1 + dy, x2: s.x2 + dx, y2: s.y2 + dy },
        ]),
      ),
      { transient: true },
    )
  }

  const onPointerUp = () => {
    const m = mode.current
    if (m.type === 'move') {
      if (m.moved) endGesture()
      else if (!m.additive) select([m.leadId])
    } else if (m.type === 'slide' || m.type === 'partEnd') {
      if (m.moved) endGesture()
    } else if (m.type === 'pan' && !m.moved && m.clearOnClick) {
      clearSelection()
    }
    mode.current = { type: 'idle' }
    setGuides([])
    setPanning(false)
  }

  const onDragOver = (e: DragEvent) => {
    const types = e.dataTransfer.types
    if (room && (types.includes(CATALOG_DRAG_TYPE) || types.includes(STRUCTURE_DRAG_TYPE))) {
      e.preventDefault()
      e.dataTransfer.dropEffect = 'copy'
    }
  }

  const onDrop = (e: DragEvent) => {
    if (!room) return
    const p = local(e)
    const at = toPlan(viewport, p.x, p.y)
    const structure = findStructureEntry(e.dataTransfer.getData(STRUCTURE_DRAG_TYPE))
    if (structure) {
      e.preventDefault()
      const name = t(`room.structure.${structure.id}`)
      if (structure.type === 'partition') addPartition(structure, name, at)
      else {
        const entry = findCatalogEntry(structure.catalogId)
        const near = nearestWall(room, at)
        if (entry)
          addOpening(entry, t(`catalog.${entry.id}`), { wallIndex: near.index, along: near.along })
      }
      return
    }
    const entry = findFloorEntry(e.dataTransfer.getData(CATALOG_DRAG_TYPE))
    if (!entry) return
    e.preventDefault()
    addFloorItem(entry, t(`catalog.${entry.id}`), at)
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
