import { useTranslation } from 'react-i18next'
import {
  WALL_THICKNESS,
  distancesToWalls,
  floorItemBounds,
  floorItemFootprint,
  boundsOfPoints,
  partitionCorners,
  partitionLength,
  roomOutline,
  roomSegments,
  wallItemFootprint,
  wallLetter,
  type Point,
  type WallSegment,
} from '../../../domain/room'
import type { FloorItem, Item, Partition, Project, Room, Unit } from '../../../domain/schema'
import { formatLength } from '../../../domain/units'
import { PALETTE, shade } from '../canvas/colors'
import type { Viewport } from '../canvas/viewport'
import { FloorItemShape } from './FloorItemShape'
import { toScreen } from './roomViewport'

const FLOOR = '#fbfaf7'
const WALL = '#475569'
const HIDDEN_ON_PLAN = new Set(['outlet', 'switch'])

interface Props {
  project: Project & { room: Room }
  viewport: Viewport
  selection: ReadonlySet<string>
  activeWallId: string | null
  colliding: ReadonlySet<string>
  outside: ReadonlySet<string>
  showDimensions: boolean
  unit: Unit
}

function pts(points: readonly Point[]): string {
  return points.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ')
}

/** Outer face of the walls: each inner corner pushed out along both walls' outward normals. */
function outerOutline(segments: readonly WallSegment[], thickness: number): Point[] {
  return segments.map((seg, i) => {
    const prev = segments[(i - 1 + segments.length) % segments.length]!
    const n1 = { x: -prev.normal.x, y: -prev.normal.y }
    const n2 = { x: -seg.normal.x, y: -seg.normal.y }
    const k = thickness / (1 + n1.x * n2.x + n1.y * n2.y)
    return { x: seg.a.x + (n1.x + n2.x) * k, y: seg.a.y + (n1.y + n2.y) * k }
  })
}

/** Rotation in degrees that keeps text along a direction readable. */
function readableAngle(dir: Point): number {
  let a = (Math.atan2(dir.y, dir.x) * 180) / Math.PI
  if (a > 90) a -= 180
  if (a <= -90) a += 180
  return a
}

export function RoomPlan({
  project,
  viewport: v,
  selection,
  activeWallId,
  colliding,
  outside,
  showDimensions,
  unit,
}: Props) {
  const { t, i18n } = useTranslation()
  const fmt = (cm: number) => formatLength(cm, unit, i18n.language)
  const { room } = project
  const s = (p: Point) => toScreen(v, p)
  const segments = roomSegments(room)
  const inner = roomOutline(room).map(s)
  const outer = outerOutline(segments, WALL_THICKNESS).map(s)
  const selectedFloor = room.items.filter((it) => selection.has(it.id))
  const selectedParts = room.partitions.filter((p) => selection.has(p.id))
  const measured =
    selection.size !== 1
      ? null
      : selectedFloor.length === 1
        ? { box: floorItemBounds(selectedFloor[0]!), exclude: undefined }
        : selectedParts.length === 1
          ? {
              box: boundsOfPoints(partitionCorners(selectedParts[0]!)),
              exclude: selectedParts[0]!.id,
            }
          : null

  return (
    <g>
      {/* Floor and walls */}
      <polygon points={pts(inner)} fill={project.floor?.color ?? FLOOR} />
      <path
        d={`M${pts(outer)}Z M${pts(inner)}Z`}
        fillRule="evenodd"
        fill={WALL}
        pointerEvents="none"
      />
      {segments.map((_, i) => {
        const wall = project.walls[i]
        if (!wall) return null
        const active = wall.id === activeWallId
        const band = [
          inner[i]!,
          inner[(i + 1) % inner.length]!,
          outer[(i + 1) % outer.length]!,
          outer[i]!,
        ]
        return (
          <polygon
            key={wall.id}
            data-wall-id={wall.id}
            points={pts(band)}
            fill={active ? PALETTE.selection : WALL}
            fillOpacity={active ? 0.9 : 0}
            className="cursor-pointer hover:fill-blue-500 hover:[fill-opacity:0.6]"
          >
            <title>{t('room.wallTitle', { letter: wallLetter(i), name: wall.name })}</title>
          </polygon>
        )
      })}

      {/* Wall items seen from above (doors, cabinets, TV unit…) */}
      {segments.map((seg, i) => {
        const wall = project.walls[i]
        if (!wall) return null
        return (
          <g key={wall.id}>
            {wall.items
              .filter((it) => !HIDDEN_ON_PLAN.has(it.shape))
              .map((it) => (
                <WallItemOnPlan
                  key={it.id}
                  item={it}
                  seg={seg}
                  wallId={wall.id}
                  viewport={v}
                  colliding={colliding.has(it.id)}
                  selected={selection.has(it.id)}
                />
              ))}
          </g>
        )
      })}

      {/* Partitions and low walls */}
      {room.partitions.map((part) => (
        <PartitionOnPlan
          key={part.id}
          part={part}
          viewport={v}
          low={part.height < room.height}
          selected={selection.has(part.id)}
          handles={selection.size === 1 && selection.has(part.id) && !part.locked}
          problem={colliding.has(part.id) || outside.has(part.id)}
          lengthLabel={selection.has(part.id) ? fmt(partitionLength(part)) : null}
        />
      ))}

      {/* Floor items, in list order (rugs first) */}
      {room.items.map((it) => (
        <FloorItemOnPlan
          key={it.id}
          item={it}
          viewport={v}
          selected={selection.has(it.id)}
          colliding={colliding.has(it.id)}
          outside={outside.has(it.id)}
        />
      ))}

      {/* Wall names and lengths */}
      {segments.map((seg, i) => {
        const wall = project.walls[i]
        if (!wall) return null
        const mid = {
          x: (seg.a.x + seg.b.x) / 2 - seg.normal.x * WALL_THICKNESS,
          y: (seg.a.y + seg.b.y) / 2 - seg.normal.y * WALL_THICKNESS,
        }
        const p = s(mid)
        const off = 16
        const lx = p.x - seg.normal.x * off
        const ly = p.y - seg.normal.y * off
        const angle = readableAngle(seg.dir)
        const label = showDimensions ? `${wallLetter(i)} · ${fmt(seg.length)}` : wallLetter(i)
        return (
          <g
            key={wall.id}
            transform={`translate(${lx} ${ly}) rotate(${angle})`}
            pointerEvents="none"
          >
            <text
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={11.5}
              fontWeight={600}
              fill={wall.id === activeWallId ? PALETTE.selection : PALETTE.dimension}
            >
              {label}
              {wall.name ? ` — ${wall.name}` : ''}
            </text>
          </g>
        )
      })}

      {/* Free space around the selected object */}
      {showDimensions &&
        measured &&
        distancesToWalls(measured.box, room, measured.exclude).map((dist, i) => {
          const a = s(dist.from)
          const b = s(dist.to)
          const mx = (a.x + b.x) / 2
          const my = (a.y + b.y) / 2
          const text = fmt(dist.distance)
          const tw = text.length * 6.2 + 8
          return (
            <g key={i} pointerEvents="none">
              <line
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke={PALETTE.measure}
                strokeDasharray="3 2"
              />
              <circle cx={b.x} cy={b.y} r={2} fill={PALETTE.measure} />
              <rect
                x={mx - tw / 2}
                y={my - 8}
                width={tw}
                height={15}
                rx={3}
                fill="white"
                fillOpacity={0.92}
              />
              <text
                x={mx}
                y={my + 3.5}
                textAnchor="middle"
                fontSize={11}
                fontWeight={600}
                fill={PALETTE.measure}
              >
                {text}
              </text>
            </g>
          )
        })}
    </g>
  )
}

function WallItemOnPlan({
  item,
  seg,
  wallId,
  viewport: v,
  colliding,
  selected,
}: {
  item: Item
  seg: WallSegment
  wallId: string
  viewport: Viewport
  colliding: boolean
  selected: boolean
}) {
  const s = (p: Point) => toScreen(v, p)
  const wallPt = (x: number, z: number) =>
    s({
      x: seg.a.x + seg.dir.x * x + seg.normal.x * z,
      y: seg.a.y + seg.dir.y * x + seg.normal.y * z,
    })

  if (item.shape === 'door' || item.shape === 'window') {
    // Opening through the wall, and for doors the leaf and its swing into the room.
    const hole = [
      wallPt(item.x, 0),
      wallPt(item.x + item.w, 0),
      wallPt(item.x + item.w, -WALL_THICKNESS),
      wallPt(item.x, -WALL_THICKNESS),
    ]
    const hinge = wallPt(item.x, 0)
    const open = wallPt(item.x, item.w)
    const closed = wallPt(item.x + item.w, 0)
    const radius = item.w * v.scale
    const reach = item.shape === 'door' ? item.w : 6
    const outline = [
      wallPt(item.x, -WALL_THICKNESS),
      wallPt(item.x + item.w, -WALL_THICKNESS),
      wallPt(item.x + item.w, reach),
      wallPt(item.x, reach),
    ]
    return (
      <g
        data-wall-id={wallId}
        data-wall-item-id={item.id}
        className={item.locked ? 'cursor-pointer' : 'cursor-ew-resize'}
      >
        {/* Invisible area so the whole door swing can be grabbed. */}
        <polygon points={pts(outline)} fill="transparent" />
        <polygon
          points={pts(hole)}
          fill={item.shape === 'door' ? FLOOR : '#e0f2fe'}
          stroke={WALL}
          strokeWidth={1}
        />
        {item.shape === 'window' ? (
          <line
            x1={(hole[0]!.x + hole[3]!.x) / 2}
            y1={(hole[0]!.y + hole[3]!.y) / 2}
            x2={(hole[1]!.x + hole[2]!.x) / 2}
            y2={(hole[1]!.y + hole[2]!.y) / 2}
            stroke="#0284c7"
            strokeWidth={1.5}
          />
        ) : (
          <>
            <line
              x1={hinge.x}
              y1={hinge.y}
              x2={open.x}
              y2={open.y}
              stroke={WALL}
              strokeWidth={1.5}
            />
            <path
              d={`M${closed.x},${closed.y} A${radius},${radius} 0 0 1 ${open.x},${open.y}`}
              fill="none"
              stroke={WALL}
              strokeWidth={0.8}
              strokeDasharray="3 2"
            />
          </>
        )}
        {selected && (
          <polygon
            points={pts(outline)}
            fill="none"
            stroke={PALETTE.selection}
            strokeWidth={2}
            pointerEvents="none"
          />
        )}
        <title>{item.name}</title>
      </g>
    )
  }

  const corners = wallItemFootprint(seg, item).map(s)
  const finish = item.kind === 'finish'
  return (
    <g
      data-wall-id={wallId}
      data-wall-item-id={item.id}
      className={item.locked ? 'cursor-pointer' : 'cursor-ew-resize'}
    >
      <polygon
        points={pts(corners)}
        fill={item.color}
        fillOpacity={finish ? 0.9 : 0.85}
        stroke={colliding ? PALETTE.collision : shade(item.color, -0.45)}
        strokeWidth={colliding ? 2 : 1}
      />
      {colliding && (
        <polygon points={pts(corners)} fill="url(#collision-hatch)" pointerEvents="none" />
      )}
      {selected && (
        <polygon
          points={pts(corners)}
          fill="none"
          stroke={PALETTE.selection}
          strokeWidth={2}
          pointerEvents="none"
        />
      )}
      <title>{item.name}</title>
    </g>
  )
}

function PartitionOnPlan({
  part,
  viewport: v,
  low,
  selected,
  handles,
  problem,
  lengthLabel,
}: {
  part: Partition
  viewport: Viewport
  low: boolean
  selected: boolean
  handles: boolean
  problem: boolean
  lengthLabel: string | null
}) {
  const corners = partitionCorners(part).map((p) => toScreen(v, p))
  const a = toScreen(v, { x: part.x1, y: part.y1 })
  const b = toScreen(v, { x: part.x2, y: part.y2 })
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
  const dir = { x: b.x - a.x, y: b.y - a.y }
  const len = Math.hypot(dir.x, dir.y) || 1
  const off = (part.thickness * v.scale) / 2 + 12
  const label = { x: mid.x - (dir.y / len) * off, y: mid.y + (dir.x / len) * off }
  return (
    <g data-partition-id={part.id} className={part.locked ? 'cursor-default' : 'cursor-move'}>
      <polygon
        points={pts(corners)}
        fill={part.color}
        stroke={problem ? PALETTE.collision : shade(part.color, -0.45)}
        strokeWidth={problem ? 2 : 1}
      />
      {low && (
        // Low walls are hatched, like a section cut below the ceiling.
        <line
          x1={corners[0]!.x}
          y1={corners[0]!.y}
          x2={corners[2]!.x}
          y2={corners[2]!.y}
          stroke={shade(part.color, -0.45)}
          strokeWidth={0.8}
          pointerEvents="none"
        />
      )}
      {selected && (
        <polygon
          points={pts(corners)}
          fill="none"
          stroke={PALETTE.selection}
          strokeWidth={2}
          pointerEvents="none"
        />
      )}
      {handles &&
        [
          { end: '1', p: a },
          { end: '2', p: b },
        ].map(({ end, p }) => (
          <circle
            key={end}
            data-partition-end={end}
            cx={p.x}
            cy={p.y}
            r={5.5}
            fill="white"
            stroke={PALETTE.selection}
            strokeWidth={2}
            className="cursor-crosshair"
          />
        ))}
      {lengthLabel && (
        <text
          x={label.x}
          y={label.y}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={11}
          fontWeight={600}
          fill={PALETTE.selection}
          stroke="white"
          strokeWidth={3}
          paintOrder="stroke"
          pointerEvents="none"
        >
          {lengthLabel}
        </text>
      )}
      <title>{part.name}</title>
    </g>
  )
}

function FloorItemOnPlan({
  item,
  viewport: v,
  selected,
  colliding,
  outside,
}: {
  item: FloorItem
  viewport: Viewport
  selected: boolean
  colliding: boolean
  outside: boolean
}) {
  const c = toScreen(v, item)
  const w = item.w * v.scale
  const d = item.d * v.scale
  const corners = floorItemFootprint(item).outline.map((p) => toScreen(v, p))
  const problem = colliding || outside
  const showLabel = w > 46 && d > 18 && item.name && item.shape !== 'rug'
  return (
    <g data-floor-id={item.id} className={item.locked ? 'cursor-default' : 'cursor-move'}>
      <g transform={`translate(${c.x} ${c.y}) rotate(${item.rotation})`}>
        <FloorItemShape shape={item.shape} w={w} d={d} color={item.color} />
      </g>
      {problem && (
        <polygon
          points={pts(corners)}
          fill={colliding ? 'url(#collision-hatch)' : 'none'}
          stroke={colliding ? PALETTE.collision : PALETTE.warning}
          strokeWidth={1.5}
          strokeDasharray={outside && !colliding ? '5 3' : undefined}
          pointerEvents="none"
        />
      )}
      {selected && (
        <polygon
          points={pts(corners)}
          fill="none"
          stroke={PALETTE.selection}
          strokeWidth={2}
          pointerEvents="none"
        />
      )}
      {showLabel && (
        <text
          x={c.x}
          y={c.y}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={11}
          fontWeight={600}
          fill={PALETTE.ink}
          stroke="white"
          strokeWidth={3}
          paintOrder="stroke"
          pointerEvents="none"
        >
          {item.name}
        </text>
      )}
      <title>{item.name}</title>
    </g>
  )
}
