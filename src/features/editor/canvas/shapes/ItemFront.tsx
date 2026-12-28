import { memo } from 'react'
import type { Item } from '../../../../domain/schema'
import { shade, textOn } from '../colors'
import { FurnitureFront } from './FurnitureFront'

export interface ScreenRect {
  x: number
  y: number
  w: number
  h: number
}

interface Props {
  item: Item
  rect: ScreenRect
  /** Pixels per centimetre, for details drawn at real size (slats, sockets). */
  scale: number
  showLabel: boolean
}

/** One item in the front view, drawn according to its shape. */
export const ItemFront = memo(function ItemFront({ item, rect, scale, showLabel }: Props) {
  const { x, y, w, h } = rect
  const stroke = shade(item.color, -0.55)
  // Outlets and switches are too small for a label; their tooltip names them.
  const labelled = showLabel && item.shape !== 'outlet' && item.shape !== 'switch'
  const label = labelled && w > 36 && h > 14 ? fitLabel(item.name, w) : null

  return (
    <g>
      <Body item={item} rect={rect} scale={scale} stroke={stroke} />
      {label && (
        <text
          x={x + w / 2}
          y={item.kind === 'finish' && h > 40 ? y + 16 : y + h / 2 + 4}
          textAnchor="middle"
          fontSize={11}
          fontWeight={600}
          fill={labelColor(item)}
          pointerEvents="none"
          stroke={labelHalo(item)}
          strokeWidth={3}
          strokeLinejoin="round"
          paintOrder="stroke"
        >
          {label}
        </text>
      )}
    </g>
  )
})

/** Halo behind labels so they stay readable over fronts and patterns. */
function labelHalo(item: Item): string {
  if (item.shape === 'tv') return shade(item.color, 0.05)
  return textOn(item.color) === '#0f172a' ? 'rgba(255,255,255,0.85)' : shade(item.color, -0.15)
}

function labelColor(item: Item): string {
  if (item.shape === 'tv') return '#e2e8f0'
  return textOn(item.color)
}

function fitLabel(name: string, widthPx: number): string {
  const max = Math.floor((widthPx - 8) / 6.4)
  if (max < 3) return ''
  return name.length > max ? `${name.slice(0, max - 1)}…` : name
}

function Body({
  item,
  rect,
  scale,
  stroke,
}: {
  item: Item
  rect: ScreenRect
  scale: number
  stroke: string
}) {
  const { x, y, w, h } = rect
  switch (item.shape) {
    case 'slats': {
      const step = Math.max(4, 4 * scale)
      const lines = []
      for (let lx = x + step; lx < x + w - 0.5; lx += step) lines.push(lx)
      return (
        <g>
          <rect
            x={x}
            y={y}
            width={w}
            height={h}
            fill={shade(item.color, 0.35)}
            stroke={stroke}
            strokeWidth={1}
          />
          {lines.map((lx) => (
            <line
              key={lx}
              x1={lx}
              x2={lx}
              y1={y}
              y2={y + h}
              stroke={shade(item.color, -0.12)}
              strokeWidth={Math.max(1, scale * 1.2)}
            />
          ))}
        </g>
      )
    }
    case 'door': {
      // Light frame (chambranle) around a darker leaf, lever handle on the right.
      const frame = Math.min(Math.max(2, 6 * scale), w * 0.12)
      const leaf = {
        x: x + frame,
        y: y + frame,
        w: Math.max(0, w - frame * 2),
        h: Math.max(0, h - frame),
      }
      const panel = Math.min(leaf.w, leaf.h) * 0.1
      const lever = Math.max(5, 12 * scale)
      const handleX = leaf.x + leaf.w - Math.max(5, 8 * scale)
      const handleY = y + h - 105 * scale
      return (
        <g>
          <rect
            x={x}
            y={y}
            width={w}
            height={h}
            fill={shade(item.color, 0.75)}
            stroke={stroke}
            strokeWidth={1.5}
          />
          <rect
            x={leaf.x}
            y={leaf.y}
            width={leaf.w}
            height={leaf.h}
            fill={item.color}
            stroke={shade(item.color, -0.3)}
            strokeWidth={1}
          />
          <rect
            x={leaf.x + panel}
            y={leaf.y + panel}
            width={Math.max(0, leaf.w - panel * 2)}
            height={Math.max(0, leaf.h - panel * 2)}
            fill="none"
            stroke={shade(item.color, 0.2)}
            strokeWidth={1}
          />
          <circle
            cx={handleX}
            cy={handleY}
            r={Math.max(1.5, 1.8 * scale)}
            fill={shade(item.color, 0.7)}
          />
          <rect
            x={handleX - lever}
            y={handleY - Math.max(1, 0.8 * scale)}
            width={lever}
            height={Math.max(2, 1.6 * scale)}
            rx={1}
            fill={shade(item.color, 0.7)}
          />
        </g>
      )
    }
    case 'window': {
      const frame = Math.max(2, 5 * scale)
      return (
        <g>
          <rect x={x} y={y} width={w} height={h} fill="#e2e8f0" stroke={stroke} strokeWidth={1.2} />
          <rect
            x={x + frame}
            y={y + frame}
            width={Math.max(0, w - frame * 2)}
            height={Math.max(0, h - frame * 2)}
            fill={item.color}
          />
          <line
            x1={x + w / 2}
            x2={x + w / 2}
            y1={y + frame}
            y2={y + h - frame}
            stroke="#e2e8f0"
            strokeWidth={frame * 0.8}
          />
        </g>
      )
    }
    case 'tv': {
      const bezel = Math.max(1.5, 1.2 * scale)
      return (
        <g>
          <rect
            x={x}
            y={y}
            width={w}
            height={h}
            rx={Math.min(3, w / 20)}
            fill={item.color}
            stroke="#020617"
            strokeWidth={1.2}
          />
          <rect
            x={x + bezel}
            y={y + bezel}
            width={Math.max(0, w - bezel * 2)}
            height={Math.max(0, h - bezel * 2)}
            fill={shade(item.color, 0.12)}
          />
        </g>
      )
    }
    case 'speaker': {
      const r = Math.min(w, h) * 0.3
      const vertical = h >= w
      const cx1 = vertical ? x + w / 2 : x + w * 0.32
      const cy1 = vertical ? y + h * 0.62 : y + h / 2
      const cx2 = vertical ? x + w / 2 : x + w * 0.75
      const cy2 = vertical ? y + h * 0.24 : y + h / 2
      return (
        <g>
          <rect
            x={x}
            y={y}
            width={w}
            height={h}
            rx={Math.min(4, w / 8)}
            fill={item.color}
            stroke={stroke}
            strokeWidth={1.2}
          />
          <circle
            cx={cx1}
            cy={cy1}
            r={r}
            fill={shade(item.color, -0.3)}
            stroke={shade(item.color, 0.25)}
            strokeWidth={1}
          />
          <circle
            cx={cx2}
            cy={cy2}
            r={r * 0.4}
            fill={shade(item.color, -0.3)}
            stroke={shade(item.color, 0.25)}
            strokeWidth={1}
          />
        </g>
      )
    }
    case 'outlet': {
      const count = Math.max(1, Math.round(item.w / 7.5))
      const cell = w / count
      const r = Math.min(cell, h) * 0.32
      return (
        <g>
          <rect
            x={x}
            y={y}
            width={w}
            height={h}
            rx={Math.min(2, h / 4)}
            fill={item.color}
            stroke="#475569"
            strokeWidth={1}
          />
          {Array.from({ length: count }, (_, i) => (
            <circle
              key={i}
              cx={x + cell * (i + 0.5)}
              cy={y + h / 2}
              r={r}
              fill="none"
              stroke="#64748b"
              strokeWidth={1}
            />
          ))}
        </g>
      )
    }
    case 'switch':
      return (
        <g>
          <rect
            x={x}
            y={y}
            width={w}
            height={h}
            rx={Math.min(2, h / 4)}
            fill={item.color}
            stroke="#475569"
            strokeWidth={1}
          />
          <rect
            x={x + w * 0.28}
            y={y + h * 0.2}
            width={w * 0.44}
            height={h * 0.6}
            rx={1}
            fill="#e2e8f0"
            stroke="#94a3b8"
            strokeWidth={0.8}
          />
        </g>
      )
    case 'radiator': {
      const step = Math.max(3, 6 * scale)
      const fins = []
      for (let fx = x + step; fx < x + w - 0.5; fx += step) fins.push(fx)
      return (
        <g>
          <rect
            x={x}
            y={y}
            width={w}
            height={h}
            rx={2}
            fill={item.color}
            stroke={shade(item.color, -0.4)}
            strokeWidth={1}
          />
          {fins.map((fx) => (
            <line
              key={fx}
              x1={fx}
              x2={fx}
              y1={y + 2}
              y2={y + h - 2}
              stroke={shade(item.color, -0.2)}
              strokeWidth={1}
            />
          ))}
        </g>
      )
    }
    case 'light':
      return (
        <g>
          <ellipse
            cx={x + w / 2}
            cy={y + h / 2}
            rx={w / 2}
            ry={h / 2}
            fill={item.color}
            stroke={stroke}
            strokeWidth={1}
          />
          <circle cx={x + w / 2} cy={y + h / 2} r={Math.min(w, h) * 0.18} fill="#fffbeb" />
        </g>
      )
    case 'panel':
      return (
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          fill={item.color}
          fillOpacity={0.7}
          stroke={stroke}
          strokeWidth={1}
          strokeDasharray="5 3"
        />
      )
    case 'shelf':
      return (
        <rect
          x={x}
          y={y}
          width={w}
          height={Math.max(2, h)}
          rx={1}
          fill={item.color}
          stroke={stroke}
          strokeWidth={1}
        />
      )
    case 'box':
      if (item.furniture) {
        return (
          <FurnitureFront
            furniture={item.furniture}
            w={item.w}
            h={item.h}
            color={item.color}
            frontColor={item.front?.color ?? item.color}
            rect={rect}
            scale={scale}
          />
        )
      }
      return (
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          rx={Math.min(2, w / 10)}
          fill={item.color}
          stroke={stroke}
          strokeWidth={1.5}
        />
      )
  }
}
