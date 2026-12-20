import { PALETTE } from './colors'

interface DimHProps {
  x1: number
  x2: number
  y: number
  label: string
  color?: string
  /** Hide the label when the line is too short to hold it. */
  minLabelWidth?: number
}

const TICK = 4

function Label({ x, y, text, color }: { x: number; y: number; text: string; color: string }) {
  const width = text.length * 6.2 + 8
  return (
    <g>
      <rect
        x={x - width / 2}
        y={y - 8}
        width={width}
        height={15}
        rx={3}
        fill="white"
        fillOpacity={0.92}
      />
      <text x={x} y={y + 3.5} textAnchor="middle" fontSize={11} fontWeight={600} fill={color}>
        {text}
      </text>
    </g>
  )
}

export function DimH({
  x1,
  x2,
  y,
  label,
  color = PALETTE.dimension,
  minLabelWidth = 28,
}: DimHProps) {
  if (Math.abs(x2 - x1) < 2) return null
  return (
    <g pointerEvents="none">
      <line x1={x1} x2={x2} y1={y} y2={y} stroke={color} strokeWidth={1} />
      <line x1={x1} x2={x1} y1={y - TICK} y2={y + TICK} stroke={color} strokeWidth={1} />
      <line x1={x2} x2={x2} y1={y - TICK} y2={y + TICK} stroke={color} strokeWidth={1} />
      {Math.abs(x2 - x1) >= minLabelWidth && (
        <Label x={(x1 + x2) / 2} y={y} text={label} color={color} />
      )}
    </g>
  )
}

interface DimVProps {
  x: number
  y1: number
  y2: number
  label: string
  color?: string
  minLabelHeight?: number
}

export function DimV({
  x,
  y1,
  y2,
  label,
  color = PALETTE.dimension,
  minLabelHeight = 16,
}: DimVProps) {
  if (Math.abs(y2 - y1) < 2) return null
  return (
    <g pointerEvents="none">
      <line x1={x} x2={x} y1={y1} y2={y2} stroke={color} strokeWidth={1} />
      <line x1={x - TICK} x2={x + TICK} y1={y1} y2={y1} stroke={color} strokeWidth={1} />
      <line x1={x - TICK} x2={x + TICK} y1={y2} y2={y2} stroke={color} strokeWidth={1} />
      {Math.abs(y2 - y1) >= minLabelHeight && (
        <Label x={x} y={(y1 + y2) / 2} text={label} color={color} />
      )}
    </g>
  )
}
