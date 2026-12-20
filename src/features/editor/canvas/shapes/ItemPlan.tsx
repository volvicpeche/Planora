import { memo } from 'react'
import type { Item } from '../../../../domain/schema'
import { shade } from '../colors'
import type { ScreenRect } from './ItemFront'

interface Props {
  item: Item
  /** Footprint on screen: x/w along the wall, y/h from the item's back to its front. */
  rect: ScreenRect
}

/** One item in the top view. */
export const ItemPlan = memo(function ItemPlan({ item, rect }: Props) {
  const { x, y, w } = rect
  const h = Math.max(2, rect.h)
  const stroke = shade(item.color, -0.45)
  switch (item.shape) {
    case 'door': {
      // Door leaf drawn open at 90° with its swing arc, hinge on the left.
      return (
        <g>
          <rect
            x={x}
            y={y}
            width={w}
            height={h}
            fill={item.color}
            stroke={stroke}
            strokeWidth={1}
          />
          <line x1={x} y1={y + h} x2={x} y2={y + h + w} stroke={stroke} strokeWidth={2} />
          <path
            d={`M ${x} ${y + h + w} A ${w} ${w} 0 0 0 ${x + w} ${y + h}`}
            fill="none"
            stroke={stroke}
            strokeWidth={1}
            strokeDasharray="4 3"
          />
        </g>
      )
    }
    case 'window':
      return (
        <g>
          <rect x={x} y={y} width={w} height={h} fill="#e2e8f0" stroke={stroke} strokeWidth={1} />
          <line
            x1={x}
            x2={x + w}
            y1={y + h / 2}
            y2={y + h / 2}
            stroke={item.color}
            strokeWidth={2}
          />
        </g>
      )
    case 'slats':
    case 'panel':
      return (
        <rect x={x} y={y} width={w} height={h} fill={item.color} stroke={stroke} strokeWidth={1} />
      )
    default:
      return (
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          rx={1.5}
          fill={item.color}
          fillOpacity={item.kind === 'device' ? 1 : 0.85}
          stroke={stroke}
          strokeWidth={1.2}
        />
      )
  }
})
