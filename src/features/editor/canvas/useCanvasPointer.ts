import { useCallback, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { boundsOf, itemRect, roundTo, wallRect, type Rect } from '../../../domain/geometry'
import { snapRect, type SnapGuide } from '../../../domain/layout'
import type { Item, ProjectSettings, Wall } from '../../../domain/schema'
import { moveItemsTo, setItemsDepthOffset, updateItem } from '../../../state/commands'
import {
  beginGesture,
  cancelGesture,
  endGesture,
  select,
  toggleSelection,
  useEditorStore,
} from '../../../state/editorStore'
import { frontRect, planRect, type ResizeHandle } from './screenRects'
import { panBy } from './viewStore'
import { screenToFront, screenToPlan, viewAt, type Viewport } from './viewport'

const DRAG_THRESHOLD_PX = 3
const SNAP_DISTANCE_PX = 8
const MIN_ITEM_SIZE = 1

type Mode =
  | { type: 'idle' }
  | { type: 'pan'; lastX: number; lastY: number }
  | {
      type: 'move'
      view: 'front' | 'plan'
      itemId: string
      startPx: { x: number; y: number }
      startCm: { x: number; y: number }
      starts: Map<string, { x: number; y: number; z: number }>
      startBox: Rect
      moved: boolean
      additive: boolean
    }
  | {
      type: 'resize'
      handle: ResizeHandle
      itemId: string
      startCm: { x: number; y: number }
      start: Rect
    }
  | {
      type: 'marquee'
      view: 'front' | 'plan'
      x0: number
      y0: number
      x1: number
      y1: number
      additive: boolean
    }

export interface Marquee {
  x: number
  y: number
  w: number
  h: number
}

interface Options {
  svgRef: React.RefObject<SVGSVGElement | null>
  wall: Wall | null
  viewport: Viewport
  settings: ProjectSettings
  spacePressed: () => boolean
}

function snapValue(
  value: number,
  candidates: number[],
  threshold: number,
): { value: number; guide: number | null } {
  let best: number | null = null
  let bestDist = threshold
  for (const c of candidates) {
    const d = Math.abs(c - value)
    if (d <= bestDist) {
      bestDist = d
      best = c
    }
  }
  return best === null ? { value, guide: null } : { value: best, guide: best }
}

export function useCanvasPointer({ svgRef, wall, viewport, settings, spacePressed }: Options) {
  const mode = useRef<Mode>({ type: 'idle' })
  const [guides, setGuides] = useState<SnapGuide[]>([])
  const [marquee, setMarquee] = useState<Marquee | null>(null)
  const [panning, setPanning] = useState(false)

  const localPoint = useCallback(
    (e: { clientX: number; clientY: number }) => {
      const box = svgRef.current?.getBoundingClientRect()
      return { x: e.clientX - (box?.left ?? 0), y: e.clientY - (box?.top ?? 0) }
    },
    [svgRef],
  )

  const snapTargets = useCallback(
    (exclude: ReadonlySet<string>): Rect[] => {
      if (!wall) return []
      return [wallRect(wall), ...wall.items.filter((it) => !exclude.has(it.id)).map(itemRect)]
    },
    [wall],
  )

  const onPointerDown = useCallback(
    (e: ReactPointerEvent<SVGSVGElement>) => {
      if (!wall) return
      const p = localPoint(e)
      const target = e.target as Element
      e.currentTarget.setPointerCapture(e.pointerId)

      if (e.button === 1 || (e.button === 0 && spacePressed())) {
        mode.current = { type: 'pan', lastX: p.x, lastY: p.y }
        setPanning(true)
        e.preventDefault()
        return
      }
      if (e.button !== 0) return

      const handle = target
        .closest('[data-handle]')
        ?.getAttribute('data-handle') as ResizeHandle | null
      const { selection } = useEditorStore.getState()
      if (handle && selection.length === 1) {
        const item = wall.items.find((it) => it.id === selection[0])
        if (item && !item.locked) {
          beginGesture()
          mode.current = {
            type: 'resize',
            handle,
            itemId: item.id,
            startCm: screenToFront(viewport, wall, p.x, p.y),
            start: itemRect(item),
          }
          return
        }
      }

      const itemEl = target.closest('[data-item-id]')
      const view = viewAt(viewport, wall, p.y)
      if (itemEl) {
        const id = itemEl.getAttribute('data-item-id')!
        const additive = e.shiftKey || e.metaKey || e.ctrlKey
        let ids = selection
        if (additive) {
          toggleSelection(id)
          return
        }
        if (!selection.includes(id)) {
          ids = [id]
          select(ids)
        }
        const moving = wall.items.filter((it) => ids.includes(it.id) && !it.locked)
        const cm =
          view === 'front'
            ? screenToFront(viewport, wall, p.x, p.y)
            : (() => {
                const pl = screenToPlan(viewport, wall, p.x, p.y)
                return { x: pl.x, y: pl.z }
              })()
        beginGesture()
        mode.current = {
          type: 'move',
          view,
          itemId: id,
          startPx: p,
          startCm: cm,
          starts: new Map(moving.map((it) => [it.id, { x: it.x, y: it.y, z: it.z }])),
          startBox: boundsOf(moving.map(itemRect)) ?? { x: 0, y: 0, w: 0, h: 0 },
          moved: false,
          additive,
        }
        return
      }

      const additive = e.shiftKey || e.metaKey || e.ctrlKey
      if (!additive) select([])
      mode.current = { type: 'marquee', view, x0: p.x, y0: p.y, x1: p.x, y1: p.y, additive }
    },
    [wall, viewport, localPoint, spacePressed],
  )

  const onPointerMove = useCallback(
    (e: ReactPointerEvent<SVGSVGElement>) => {
      const m = mode.current
      if (!wall || m.type === 'idle') return
      const p = localPoint(e)
      const snapping = settings.snap && !e.altKey
      const threshold = SNAP_DISTANCE_PX / viewport.scale
      const grid = (value: number) => (snapping ? roundTo(value, settings.gridCm) : value)

      if (m.type === 'pan') {
        panBy(p.x - m.lastX, p.y - m.lastY)
        mode.current = { ...m, lastX: p.x, lastY: p.y }
        return
      }

      if (m.type === 'marquee') {
        const next = { ...m, x1: p.x, y1: p.y }
        mode.current = next
        setMarquee({
          x: Math.min(m.x0, p.x),
          y: Math.min(m.y0, p.y),
          w: Math.abs(p.x - m.x0),
          h: Math.abs(p.y - m.y0),
        })
        return
      }

      if (m.type === 'move') {
        if (!m.moved && Math.hypot(p.x - m.startPx.x, p.y - m.startPx.y) < DRAG_THRESHOLD_PX) return
        mode.current = { ...m, moved: true }
        if (m.starts.size === 0) return
        const exclude = new Set(m.starts.keys())
        if (m.view === 'front') {
          const cm = screenToFront(viewport, wall, p.x, p.y)
          let dx = grid(m.startBox.x + cm.x - m.startCm.x) - m.startBox.x
          let dy = grid(m.startBox.y + cm.y - m.startCm.y) - m.startBox.y
          let found: SnapGuide[] = []
          if (snapping) {
            const res = snapRect(
              { ...m.startBox, x: m.startBox.x + dx, y: m.startBox.y + dy },
              snapTargets(exclude),
              threshold,
            )
            for (const g of res.guides) {
              if (g.axis === 'x') dx += res.dx
              else dy += res.dy
            }
            found = res.guides
          }
          setGuides(found)
          const positions = new Map(
            [...m.starts].map(([id, s]) => [id, { x: s.x + dx, y: s.y + dy }]),
          )
          moveItemsTo(positions)
        } else {
          const pl = screenToPlan(viewport, wall, p.x, p.y)
          let dx = grid(m.startBox.x + pl.x - m.startCm.x) - m.startBox.x
          const dz = pl.z - m.startCm.y
          let found: SnapGuide[] = []
          if (snapping) {
            const res = snapRect(
              { ...m.startBox, x: m.startBox.x + dx },
              snapTargets(exclude),
              threshold,
            )
            const gx = res.guides.filter((g) => g.axis === 'x')
            if (gx.length) dx += res.dx
            found = gx
          }
          setGuides(found)
          moveItemsTo(new Map([...m.starts].map(([id, s]) => [id, { x: s.x + dx, y: s.y }])))
          setItemsDepthOffset(
            new Map([...m.starts].map(([id, s]) => [id, Math.max(0, grid(s.z + dz))])),
          )
        }
        return
      }

      if (m.type === 'resize') {
        const cm = screenToFront(viewport, wall, p.x, p.y)
        const dx = cm.x - m.startCm.x
        const dy = cm.y - m.startCm.y
        const targets = snapTargets(new Set([m.itemId]))
        const xs = targets.flatMap((r) => [r.x, r.x + r.w / 2, r.x + r.w])
        const ys = targets.flatMap((r) => [r.y, r.y + r.h / 2, r.y + r.h])
        let x1 = m.start.x
        let x2 = m.start.x + m.start.w
        let y1 = m.start.y
        let y2 = m.start.y + m.start.h
        const found: SnapGuide[] = []
        const edge = (value: number, axis: 'x' | 'y') => {
          const v = grid(value)
          if (!snapping) return v
          const res = snapValue(v, axis === 'x' ? xs : ys, threshold)
          if (res.guide !== null) found.push({ axis, value: res.guide })
          return res.value
        }
        if (m.handle.includes('w')) x1 = Math.min(edge(x1 + dx, 'x'), x2 - MIN_ITEM_SIZE)
        if (m.handle.includes('e')) x2 = Math.max(edge(x2 + dx, 'x'), x1 + MIN_ITEM_SIZE)
        if (m.handle.includes('s')) y1 = Math.min(edge(y1 + dy, 'y'), y2 - MIN_ITEM_SIZE)
        if (m.handle.includes('n')) y2 = Math.max(edge(y2 + dy, 'y'), y1 + MIN_ITEM_SIZE)
        x1 = Math.max(0, x1)
        y1 = Math.max(0, y1)
        x2 = Math.min(wall.width, x2)
        y2 = Math.min(wall.height, y2)
        setGuides(found)
        updateItem(m.itemId, { x: x1, y: y1, w: x2 - x1, h: y2 - y1 })
      }
    },
    [wall, viewport, settings, localPoint, snapTargets],
  )

  const finish = useCallback(
    (e: ReactPointerEvent<SVGSVGElement>, cancelled = false) => {
      const m = mode.current
      mode.current = { type: 'idle' }
      setGuides([])
      setMarquee(null)
      setPanning(false)
      if (e.currentTarget.hasPointerCapture(e.pointerId))
        e.currentTarget.releasePointerCapture(e.pointerId)
      if (!wall) return
      if (m.type === 'move' || m.type === 'resize') {
        if (cancelled) cancelGesture()
        else endGesture()
        // A click (no drag) on an item of a multi-selection selects only that item.
        if (m.type === 'move' && !m.moved && !m.additive && !cancelled) select([m.itemId])
      }
      if (m.type === 'marquee' && !cancelled) {
        const box = {
          x: Math.min(m.x0, m.x1),
          y: Math.min(m.y0, m.y1),
          w: Math.abs(m.x1 - m.x0),
          h: Math.abs(m.y1 - m.y0),
        }
        if (box.w < 3 && box.h < 3) return
        const hit = (r: Rect) =>
          r.x < box.x + box.w && r.x + r.w > box.x && r.y < box.y + box.h && r.y + r.h > box.y
        const ids = wall.items
          .filter((it: Item) =>
            hit(m.view === 'front' ? frontRect(viewport, wall, it) : planRect(viewport, wall, it)),
          )
          .map((it) => it.id)
        const current = useEditorStore.getState().selection
        select(m.additive ? [...current, ...ids] : ids)
      }
    },
    [wall, viewport],
  )

  const cancel = useCallback(() => {
    const m = mode.current
    if (m.type === 'move' || m.type === 'resize') cancelGesture()
    mode.current = { type: 'idle' }
    setGuides([])
    setMarquee(null)
  }, [])

  return {
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: (e: ReactPointerEvent<SVGSVGElement>) => finish(e),
      onPointerCancel: (e: ReactPointerEvent<SVGSVGElement>) => finish(e, true),
    },
    guides,
    marquee,
    panning,
    cancel,
  }
}
