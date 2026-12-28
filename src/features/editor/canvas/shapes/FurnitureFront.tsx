import type { Furniture } from '../../../../domain/furniture'
import { BOARD, furnitureLayout } from '../../../../domain/furniture'
import type { Rect } from '../../../../domain/geometry'
import { luminance, shade } from '../colors'
import type { ScreenRect } from './ItemFront'

interface Props {
  furniture: Furniture
  /** Item size in cm. */
  w: number
  h: number
  color: string
  /** Colour of the doors and drawers. */
  frontColor: string
  rect: ScreenRect
  scale: number
}

/** Cabinet front: body, base, open or closed columns, shelves, drawers and handles. */
export function FurnitureFront({ furniture, w, h, color, frontColor, rect, scale }: Props) {
  const layout = furnitureLayout(furniture, w, h)
  // Local cm (y up from the item's bottom) to screen.
  const toScreen = (r: Rect) => ({
    x: rect.x + r.x * scale,
    y: rect.y + rect.h - (r.y + r.h) * scale,
    width: Math.max(0, r.w * scale),
    height: Math.max(0, r.h * scale),
  })
  const screenY = (y: number) => rect.y + rect.h - y * scale

  const edge = shade(color, -0.55)
  const front = shade(frontColor, 0.08)
  const frontLine = shade(frontColor, -0.35)
  const recess = shade(color, -0.14)
  const line = shade(color, -0.35)
  // Handles stand out on dark fronts too.
  const handleColor = shade(frontColor, luminance(frontColor) < 0.08 ? 0.55 : -0.65)
  const detailed = rect.w > 24 && rect.h > 16
  const boardPx = Math.max(1, BOARD * scale)

  return (
    <g>
      {layout.plinth && (
        <rect
          {...toScreen(layout.plinth)}
          fill={shade(color, -0.3)}
          stroke={edge}
          strokeWidth={1}
        />
      )}
      {layout.legs.map((leg, i) => (
        <rect key={i} {...toScreen(leg)} fill={shade(color, -0.55)} />
      ))}
      <rect {...toScreen(layout.body)} rx={1} fill={color} stroke={edge} strokeWidth={1.5} />

      {detailed &&
        layout.columns.map((col, ci) => {
          const c = toScreen(col.rect)
          const open = col.doors.length === 0
          return (
            <g key={ci}>
              {open && <rect {...c} fill={recess} />}
              {/* Shelves: solid in open columns, dashed behind doors. */}
              {layout.shelves.map((y) => (
                <line
                  key={y}
                  x1={c.x}
                  x2={c.x + c.width}
                  y1={screenY(y)}
                  y2={screenY(y)}
                  stroke={line}
                  strokeWidth={open ? boardPx : 1}
                  strokeDasharray={open ? undefined : '3 3'}
                  strokeOpacity={open ? 1 : 0}
                />
              ))}
              {col.doors.map((door, di) => {
                const d = toScreen(door.rect)
                return (
                  <g key={di}>
                    <rect {...d} rx={0.8} fill={front} stroke={frontLine} strokeWidth={1} />
                    {layout.shelves.map((y) => (
                      <line
                        key={y}
                        x1={d.x + 2}
                        x2={d.x + d.width - 2}
                        y1={screenY(y)}
                        y2={screenY(y)}
                        stroke={frontLine}
                        strokeWidth={1}
                        strokeDasharray="3 3"
                        strokeOpacity={0.45}
                      />
                    ))}
                    <Handle
                      style={furniture.handle}
                      vertical
                      x={
                        door.hinge === 'left'
                          ? d.x + d.width - Math.max(4, 3.5 * scale)
                          : d.x + Math.max(4, 3.5 * scale)
                      }
                      y={d.y + d.height / 2}
                      length={Math.min(d.height * 0.3, 18 * scale)}
                      scale={scale}
                      color={handleColor}
                    />
                  </g>
                )
              })}
            </g>
          )
        })}

      {detailed &&
        layout.drawers.map((dr, i) => {
          const d = toScreen(dr)
          return (
            <g key={`dr-${i}`}>
              <rect {...d} rx={0.8} fill={front} stroke={frontLine} strokeWidth={1} />
              <Handle
                style={furniture.handle}
                x={d.x + d.width / 2}
                y={d.y + Math.min(d.height / 2, Math.max(4, 5 * scale))}
                length={Math.min(d.width * 0.35, 25 * scale)}
                scale={scale}
                color={handleColor}
              />
            </g>
          )
        })}
    </g>
  )
}

function Handle({
  style,
  x,
  y,
  length,
  scale,
  color,
  vertical,
}: {
  style: Furniture['handle']
  x: number
  y: number
  length: number
  scale: number
  color: string
  vertical?: boolean
}) {
  if (style === 'none') return null
  if (style === 'knob') return <circle cx={x} cy={y} r={Math.max(1.5, 1.4 * scale)} fill={color} />
  const thickness = Math.max(1.5, 1.2 * scale)
  return vertical ? (
    <rect
      x={x - thickness / 2}
      y={y - length / 2}
      width={thickness}
      height={length}
      rx={thickness / 2}
      fill={color}
    />
  ) : (
    <rect
      x={x - length / 2}
      y={y - thickness / 2}
      width={length}
      height={thickness}
      rx={thickness / 2}
      fill={color}
    />
  )
}
