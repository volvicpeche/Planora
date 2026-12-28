import { useTranslation } from 'react-i18next'
import type { Collision } from '../../../domain/collisions'
import type { Item, Unit, Wall } from '../../../domain/schema'
import { formatLength } from '../../../domain/units'
import { PALETTE } from './colors'
import { DimH, DimV } from './Dimensions'
import { chainEdges, gapBelow, horizontalGaps, isStructural } from './dimensionsLogic'
import { ItemFront, type ScreenRect } from './shapes/ItemFront'
import { frontRect, type ResizeHandle } from './screenRects'
import { frontX, frontY, type Viewport } from './viewport'

const HANDLES: ResizeHandle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']
const HANDLE_CURSOR: Record<ResizeHandle, string> = {
  n: 'ns-resize',
  s: 'ns-resize',
  e: 'ew-resize',
  w: 'ew-resize',
  ne: 'nesw-resize',
  sw: 'nesw-resize',
  nw: 'nwse-resize',
  se: 'nwse-resize',
}

interface Props {
  wall: Wall
  viewport: Viewport
  selection: ReadonlySet<string>
  collisions: readonly Collision[]
  colliding: ReadonlySet<string>
  outOfBounds: ReadonlySet<string>
  showDimensions: boolean
  unit: Unit
}

export function FrontView({
  wall,
  viewport: v,
  selection,
  collisions,
  colliding,
  outOfBounds,
  showDimensions,
  unit,
}: Props) {
  const { t, i18n } = useTranslation()
  const fmt = (cm: number) => formatLength(cm, unit, i18n.language)
  const left = frontX(v, 0)
  const right = frontX(v, wall.width)
  const top = frontY(v, wall, wall.height)
  const floor = frontY(v, wall, 0)
  const selected = wall.items.filter((it) => selection.has(it.id))
  const single = selected.length === 1 ? selected[0]! : null
  // Objects fixed on the selected support.
  const attached = single ? wall.items.filter((it) => it.parentId === single.id) : []

  return (
    <g>
      <text
        x={left}
        y={top - 66}
        fontSize={12}
        fontWeight={700}
        fill={PALETTE.ink}
        letterSpacing={0.5}
      >
        {t('canvas.frontView').toUpperCase()}
      </text>

      <rect
        x={left}
        y={top}
        width={right - left}
        height={floor - top}
        fill={wall.finish?.color ?? PALETTE.wall}
        stroke={PALETTE.wallStroke}
        strokeWidth={1.5}
      />

      {wall.items.map((it) => {
        const rect = frontRect(v, wall, it)
        return (
          <g
            key={it.id}
            data-item-id={it.id}
            data-view="front"
            style={{ cursor: it.locked ? 'default' : 'move' }}
          >
            <title>{`${it.name} — ${fmt(it.w)} × ${fmt(it.h)}`}</title>
            <ItemFront item={it} rect={rect} scale={v.scale} showLabel />
          </g>
        )
      })}

      {/* Floor */}
      <line
        x1={left - 20}
        x2={right + 20}
        y1={floor}
        y2={floor}
        stroke={PALETTE.ink}
        strokeWidth={2}
      />

      {/* Problems */}
      {collisions.map((c) => {
        const r = frontRect(v, wall, c.overlap)
        return (
          <rect
            key={`${c.a}-${c.b}`}
            x={r.x}
            y={r.y}
            width={Math.max(2, r.w)}
            height={Math.max(2, r.h)}
            fill="url(#collision-hatch)"
            stroke={PALETTE.collision}
            strokeWidth={1.5}
            strokeDasharray="4 2"
            pointerEvents="none"
          />
        )
      })}
      {wall.items.map((it) => {
        if (!colliding.has(it.id) && !outOfBounds.has(it.id)) return null
        const r = frontRect(v, wall, it)
        return (
          <rect
            key={`warn-${it.id}`}
            x={r.x - 1}
            y={r.y - 1}
            width={r.w + 2}
            height={r.h + 2}
            fill="none"
            stroke={colliding.has(it.id) ? PALETTE.collision : PALETTE.warning}
            strokeWidth={1.5}
            strokeDasharray={outOfBounds.has(it.id) ? '6 3' : undefined}
            pointerEvents="none"
          />
        )
      })}

      {/* Selection */}
      {selected.map((it) => {
        const r = frontRect(v, wall, it)
        return (
          <rect
            key={`sel-${it.id}`}
            x={r.x - 2}
            y={r.y - 2}
            width={r.w + 4}
            height={r.h + 4}
            fill="none"
            stroke={PALETTE.selection}
            strokeWidth={1.5}
            strokeDasharray={it.locked ? '3 3' : undefined}
            pointerEvents="none"
          />
        )
      })}
      {attached.map((it) => {
        const r = frontRect(v, wall, it)
        return (
          <rect
            key={`att-${it.id}`}
            x={r.x - 2}
            y={r.y - 2}
            width={r.w + 4}
            height={r.h + 4}
            fill="none"
            stroke={PALETTE.measure}
            strokeWidth={1.5}
            strokeDasharray="2 3"
            pointerEvents="none"
          />
        )
      })}
      {single && !single.locked && <Handles rect={frontRect(v, wall, single)} />}

      {showDimensions && (
        <g>
          <DimH
            x1={left}
            x2={right}
            y={top - 46}
            label={fmt(wall.width)}
            color={PALETTE.dimensionStrong}
          />
          <DimV
            x={left - 44}
            y1={top}
            y2={floor}
            label={fmt(wall.height)}
            color={PALETTE.dimensionStrong}
          />
          <Chain wall={wall} v={v} y={top - 20} fmt={fmt} />
          {single && <SelectedDims wall={wall} v={v} item={single} fmt={fmt} />}
        </g>
      )}
    </g>
  )
}

function Chain({
  wall,
  v,
  y,
  fmt,
}: {
  wall: Wall
  v: Viewport
  y: number
  fmt: (cm: number) => string
}) {
  const edges = chainEdges(wall)
  if (edges.length <= 2) return null
  return (
    <g>
      {edges.slice(1).map((edge, i) => {
        const start = edges[i]!
        return (
          <DimH
            key={`${start}-${edge}`}
            x1={frontX(v, start)}
            x2={frontX(v, edge)}
            y={y}
            label={fmt(edge - start)}
          />
        )
      })}
    </g>
  )
}

function SelectedDims({
  wall,
  v,
  item,
  fmt,
}: {
  wall: Wall
  v: Viewport
  item: Item
  fmt: (cm: number) => string
}) {
  const r = frontRect(v, wall, item)
  const gaps = horizontalGaps(wall, item)
  const below = gapBelow(wall, item)
  // Above the middle, so these labels do not cover the height label.
  const gapY = r.y + Math.max(6, r.h * 0.25)
  const color = PALETTE.measure
  return (
    <g>
      {!isStructural(item, wall) && (
        <DimH x1={r.x} x2={r.x + r.w} y={r.y - 12} label={fmt(item.w)} color={color} />
      )}
      <DimV x={r.x + r.w + 14} y1={r.y} y2={r.y + r.h} label={fmt(item.h)} color={color} />
      {below.to - below.from > 0.05 && (
        <DimV
          x={r.x + r.w / 2}
          y1={frontY(v, wall, below.from)}
          y2={r.y + r.h}
          label={fmt(below.to - below.from)}
          color={PALETTE.selection}
        />
      )}
      {gaps.left.to - gaps.left.from > 0.05 && (
        <DimH
          x1={frontX(v, gaps.left.from)}
          x2={r.x}
          y={gapY}
          label={fmt(gaps.left.to - gaps.left.from)}
          color={PALETTE.selection}
        />
      )}
      {gaps.right.to - gaps.right.from > 0.05 && (
        <DimH
          x1={r.x + r.w}
          x2={frontX(v, gaps.right.to)}
          y={gapY}
          label={fmt(gaps.right.to - gaps.right.from)}
          color={PALETTE.selection}
        />
      )}
    </g>
  )
}

function Handles({ rect }: { rect: ScreenRect }) {
  const size = 8
  const pos = (h: ResizeHandle) => {
    const x = h.includes('w') ? rect.x : h.includes('e') ? rect.x + rect.w : rect.x + rect.w / 2
    const y = h.includes('n') ? rect.y : h.includes('s') ? rect.y + rect.h : rect.y + rect.h / 2
    return { x, y }
  }
  return (
    <g>
      {HANDLES.map((h) => {
        // Skip edge handles on items too small to show them all.
        if (h.length === 1 && (rect.w < 24 || rect.h < 24)) return null
        const { x, y } = pos(h)
        return (
          <rect
            key={h}
            data-handle={h}
            x={x - size / 2}
            y={y - size / 2}
            width={size}
            height={size}
            rx={1.5}
            fill="white"
            stroke={PALETTE.selection}
            strokeWidth={1.5}
            style={{ cursor: HANDLE_CURSOR[h] }}
          />
        )
      })}
    </g>
  )
}
