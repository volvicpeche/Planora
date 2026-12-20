import { collidingIds, findCollisions, findOutOfBounds } from '../../../domain/collisions'
import { findRoomProblems } from '../../../domain/room'
import type { Project, Room, Wall } from '../../../domain/schema'
import { RoomPlan } from '../room/RoomPlan'
import { FrontView } from '../canvas/FrontView'
import { PlanView } from '../canvas/PlanView'
import { MARGINS, type Viewport } from '../canvas/viewport'

export const HEADER = 64
const FONT = "Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"

export interface DrawingText {
  title: string
  subtitle: string
  footer: string
}

const EMPTY = new Set<string>()

/** Floor plan of the whole room, with the same header and footer as the wall drawing. */
export function RoomDrawing({
  project,
  room,
  text,
  width,
  height,
  viewport,
}: {
  project: Project
  room: Room
  text: DrawingText
  width: number
  height: number
  viewport: Viewport
}) {
  const problems = findRoomProblems(project)
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      fontFamily={FONT}
    >
      <defs>
        <pattern
          id="collision-hatch"
          width={6}
          height={6}
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width={6} height={6} fill="#dc2626" fillOpacity={0.12} />
          <line x1={0} y1={0} x2={0} y2={6} stroke="#dc2626" strokeWidth={2} strokeOpacity={0.5} />
        </pattern>
      </defs>
      <rect width={width} height={height} fill="#ffffff" />
      <text x={MARGINS.left} y={34} fontSize={20} fontWeight={700} fill="#0f172a">
        {text.title}
      </text>
      <text x={MARGINS.left} y={54} fontSize={12} fill="#64748b">
        {text.subtitle}
      </text>
      <g transform={`translate(0 ${HEADER})`}>
        <RoomPlan
          project={{ ...project, room }}
          viewport={viewport}
          selection={EMPTY}
          activeWallId={null}
          colliding={new Set(problems.collisions.flat())}
          outside={new Set(problems.outside)}
          showDimensions={project.settings.showDimensions}
          unit={project.settings.unit}
        />
      </g>
      <text x={width - MARGINS.right} y={height - 14} fontSize={11} fill="#94a3b8" textAnchor="end">
        {text.footer}
      </text>
    </svg>
  )
}

export function Drawing({
  wall,
  project,
  text,
  width,
  height,
  viewport,
  depth,
}: {
  wall: Wall
  project: Project
  text: DrawingText
  width: number
  height: number
  viewport: Viewport
  depth: number
}) {
  const collisions = findCollisions(wall.items)
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      fontFamily={FONT}
    >
      <defs>
        <pattern
          id="collision-hatch"
          width={6}
          height={6}
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width={6} height={6} fill="#dc2626" fillOpacity={0.12} />
          <line x1={0} y1={0} x2={0} y2={6} stroke="#dc2626" strokeWidth={2} strokeOpacity={0.5} />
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
      <rect width={width} height={height} fill="#ffffff" />
      <text x={MARGINS.left} y={34} fontSize={20} fontWeight={700} fill="#0f172a">
        {text.title}
      </text>
      <text x={MARGINS.left} y={54} fontSize={12} fill="#64748b">
        {text.subtitle}
      </text>
      <g transform={`translate(0 ${HEADER})`}>
        <FrontView
          wall={wall}
          viewport={viewport}
          selection={EMPTY}
          collisions={collisions}
          colliding={collidingIds(collisions)}
          outOfBounds={new Set(findOutOfBounds(wall))}
          showDimensions={project.settings.showDimensions}
          unit={project.settings.unit}
        />
        <PlanView
          wall={wall}
          viewport={viewport}
          depth={depth}
          selection={EMPTY}
          colliding={EMPTY}
          showDimensions={project.settings.showDimensions}
          unit={project.settings.unit}
        />
      </g>
      <text x={width - MARGINS.right} y={height - 14} fontSize={11} fill="#94a3b8" textAnchor="end">
        {text.footer}
      </text>
    </svg>
  )
}
