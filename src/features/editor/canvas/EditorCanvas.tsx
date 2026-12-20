import { useEffect, useMemo, useRef, type DragEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { collidingIds, findCollisions, findOutOfBounds } from '../../../domain/collisions'
import { findAnyCatalogEntry } from '../../../state/catalogStore'
import { addFromCatalog } from '../../../state/commands'
import { getActiveWall, useEditorStore } from '../../../state/editorStore'
import { PALETTE } from './colors'
import { CATALOG_DRAG_TYPE, isTyping } from './dom'
import { FrontView } from './FrontView'
import { PlanView } from './PlanView'
import { useCanvasPointer } from './useCanvasPointer'
import { fitToView, setContainerSize, useViewStore, zoomBy } from './viewStore'
import { frontX, frontY, planDepthFor, planY, screenToFront, viewAt } from './viewport'

export function EditorCanvas() {
  const { t } = useTranslation()
  const containerRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const space = useRef(false)

  const wall = useEditorStore((s) => getActiveWall(s))
  const settings = useEditorStore((s) => s.project?.settings)
  const selectionList = useEditorStore((s) => s.selection)
  const { viewport, container, autoFit } = useViewStore()

  const selection = useMemo(() => new Set(selectionList), [selectionList])
  const collisions = useMemo(() => (wall ? findCollisions(wall.items) : []), [wall])
  const colliding = useMemo(() => collidingIds(collisions), [collisions])
  const outOfBounds = useMemo(() => new Set(wall ? findOutOfBounds(wall) : []), [wall])
  const depth = useMemo(() => planDepthFor(wall?.items ?? []), [wall])

  const pointer = useCanvasPointer({
    svgRef,
    wall,
    viewport,
    settings: settings ?? { gridCm: 1, snap: true, showDimensions: true, unit: 'cm' },
    spacePressed: () => space.current,
  })

  // Track the container size.
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return
      const { width, height } = entry.contentRect
      setContainerSize({ width, height })
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Refit while the user has not zoomed or panned.
  const wallWidth = wall?.width
  const wallHeight = wall?.height
  useEffect(() => {
    if (!autoFit || wallWidth === undefined || wallHeight === undefined) return
    fitToView({ width: wallWidth, height: wallHeight }, depth)
  }, [autoFit, wallWidth, wallHeight, depth, container.width, container.height])

  // Wheel: zoom with Ctrl/⌘ (and trackpad pinch), pan otherwise. Needs a non-passive listener.
  useEffect(() => {
    const el = svgRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const box = el.getBoundingClientRect()
      if (e.ctrlKey || e.metaKey) {
        zoomBy(Math.exp(-e.deltaY * 0.0025), { x: e.clientX - box.left, y: e.clientY - box.top })
      } else {
        useViewStore.setState((s) => ({
          viewport: { ...s.viewport, ox: s.viewport.ox - e.deltaX, oy: s.viewport.oy - e.deltaY },
          autoFit: false,
        }))
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  // Space bar: hold to pan. Escape: cancel the current drag.
  const { cancel } = pointer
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

  const onDragOver = (e: DragEvent) => {
    if (e.dataTransfer.types.includes(CATALOG_DRAG_TYPE)) {
      e.preventDefault()
      e.dataTransfer.dropEffect = 'copy'
    }
  }

  const onDrop = (e: DragEvent) => {
    const id = e.dataTransfer.getData(CATALOG_DRAG_TYPE)
    const entry = id ? findAnyCatalogEntry(id) : undefined
    if (!entry || !wall) return
    e.preventDefault()
    const box = svgRef.current!.getBoundingClientRect()
    const px = e.clientX - box.left
    const py = e.clientY - box.top
    const at = screenToFront(viewport, wall, px, py)
    addFromCatalog(
      entry,
      t(`catalog.${entry.id}`),
      viewAt(viewport, wall, py) === 'front' ? at : { x: at.x },
    )
  }

  if (!wall || !settings) return <div ref={containerRef} className="h-full w-full" />

  const gridStep = [10, 50, 100, 500].map((cm) => cm * viewport.scale).find((px) => px >= 14) ?? 14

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
        style={{ cursor: pointer.panning ? 'grabbing' : undefined }}
        role="application"
        aria-label={t('canvas.label')}
        {...pointer.handlers}
      >
        <defs>
          <pattern
            id="dot-grid"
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
          <pattern
            id="wall-hatch"
            width={6}
            height={6}
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width={6} height={6} fill="#cbd5e1" />
            <line x1={0} y1={0} x2={0} y2={6} stroke="#94a3b8" strokeWidth={1.5} />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#dot-grid)" />

        <FrontView
          wall={wall}
          viewport={viewport}
          selection={selection}
          collisions={collisions}
          colliding={colliding}
          outOfBounds={outOfBounds}
          showDimensions={settings.showDimensions}
          unit={settings.unit}
        />
        <PlanView
          wall={wall}
          viewport={viewport}
          depth={depth}
          selection={selection}
          colliding={colliding}
          showDimensions={settings.showDimensions}
          unit={settings.unit}
        />

        {pointer.guides.map((g, i) =>
          g.axis === 'x' ? (
            <line
              key={i}
              x1={frontX(viewport, g.value)}
              x2={frontX(viewport, g.value)}
              y1={frontY(viewport, wall, wall.height) - 10}
              y2={planY(viewport, wall, depth)}
              stroke={PALETTE.guide}
              strokeWidth={1}
              strokeDasharray="4 3"
              pointerEvents="none"
            />
          ) : (
            <line
              key={i}
              x1={frontX(viewport, 0) - 10}
              x2={frontX(viewport, wall.width) + 10}
              y1={frontY(viewport, wall, g.value)}
              y2={frontY(viewport, wall, g.value)}
              stroke={PALETTE.guide}
              strokeWidth={1}
              strokeDasharray="4 3"
              pointerEvents="none"
            />
          ),
        )}

        {pointer.marquee && (
          <rect
            x={pointer.marquee.x}
            y={pointer.marquee.y}
            width={pointer.marquee.w}
            height={pointer.marquee.h}
            fill={PALETTE.selection}
            fillOpacity={0.08}
            stroke={PALETTE.selection}
            strokeDasharray="4 2"
            pointerEvents="none"
          />
        )}
      </svg>
    </div>
  )
}
