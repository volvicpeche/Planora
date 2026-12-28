import { cornerSofaLayout } from '../../../domain/floorShape'
import type { FloorShape } from '../../../domain/schema'
import { shade } from '../canvas/colors'

/**
 * Top view of a floor object, drawn in screen pixels around (0, 0).
 * The object's back is at the top (−d/2) before rotation.
 */
export function FloorItemShape({
  shape,
  w,
  d,
  color,
}: {
  shape: FloorShape
  w: number
  d: number
  color: string
}) {
  const stroke = shade(color, -0.45)
  const dark = shade(color, -0.15)
  const light = shade(color, 0.35)
  const x = -w / 2
  const y = -d / 2
  const sw = 1.2
  const r = Math.min(4, w / 8, d / 8)

  switch (shape) {
    case 'sofa':
    case 'armchair': {
      const back = Math.max(2, d * 0.22)
      const arm = Math.max(2, Math.min(w * (shape === 'armchair' ? 0.18 : 0.1), d * 0.25))
      const seatW = w - arm * 2
      const n = shape === 'armchair' ? 1 : w >= 220 ? 3 : 2
      return (
        <g>
          <rect
            x={x}
            y={y}
            width={w}
            height={d}
            rx={r}
            fill={color}
            stroke={stroke}
            strokeWidth={sw}
          />
          <rect
            x={x}
            y={y}
            width={w}
            height={back}
            rx={r}
            fill={dark}
            stroke={stroke}
            strokeWidth={sw}
          />
          <rect
            x={x}
            y={y}
            width={arm}
            height={d}
            rx={r}
            fill={dark}
            stroke={stroke}
            strokeWidth={sw}
          />
          <rect
            x={x + w - arm}
            y={y}
            width={arm}
            height={d}
            rx={r}
            fill={dark}
            stroke={stroke}
            strokeWidth={sw}
          />
          {Array.from({ length: n - 1 }, (_, i) => {
            const cx = x + arm + (seatW * (i + 1)) / n
            return (
              <line
                key={i}
                x1={cx}
                x2={cx}
                y1={y + back + 2}
                y2={y + d - 2}
                stroke={stroke}
                strokeWidth={0.8}
                strokeOpacity={0.6}
              />
            )
          })}
        </g>
      )
    }
    case 'cornerSofa': {
      const { seatD, chaiseW } = cornerSofaLayout(w, d)
      const back = Math.max(2, seatD * 0.24)
      const arm = Math.max(2, Math.min(w * 0.06, seatD * 0.25))
      const outline = [
        [x, y],
        [x + w, y],
        [x + w, y + d],
        [x + w - chaiseW, y + d],
        [x + w - chaiseW, y + seatD],
        [x, y + seatD],
      ]
        .map((p) => p.join(','))
        .join(' ')
      return (
        <g>
          <polygon
            points={outline}
            fill={color}
            stroke={stroke}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          <rect x={x} y={y} width={w} height={back} fill={dark} stroke={stroke} strokeWidth={sw} />
          <rect
            x={x}
            y={y}
            width={arm}
            height={seatD}
            fill={dark}
            stroke={stroke}
            strokeWidth={sw}
          />
          <rect
            x={x + w - arm}
            y={y}
            width={arm}
            height={d}
            fill={dark}
            stroke={stroke}
            strokeWidth={sw}
          />
          <line
            x1={x + w - chaiseW}
            x2={x + w - chaiseW}
            y1={y + back}
            y2={y + seatD}
            stroke={stroke}
            strokeWidth={0.8}
            strokeOpacity={0.6}
          />
          <line
            x1={x + w - chaiseW}
            x2={x + w - arm}
            y1={y + seatD}
            y2={y + seatD}
            stroke={stroke}
            strokeWidth={0.8}
            strokeOpacity={0.6}
            strokeDasharray="3 2"
          />
        </g>
      )
    }
    case 'bed': {
      const head = Math.max(2, d * 0.04)
      const pillowH = d * 0.12
      const pillows = w >= 120 ? 2 : 1
      const gap = w * 0.06
      const pw = (w - gap * (pillows + 1)) / pillows
      return (
        <g>
          <rect
            x={x}
            y={y}
            width={w}
            height={d}
            rx={r}
            fill={light}
            stroke={stroke}
            strokeWidth={sw}
          />
          <rect x={x} y={y} width={w} height={head} fill={stroke} />
          {Array.from({ length: pillows }, (_, i) => (
            <rect
              key={i}
              x={x + gap + i * (pw + gap)}
              y={y + head + d * 0.03}
              width={pw}
              height={pillowH}
              rx={pillowH / 3}
              fill="#ffffff"
              stroke={stroke}
              strokeWidth={0.8}
            />
          ))}
          <rect
            x={x}
            y={y + d * 0.3}
            width={w}
            height={d * 0.7}
            rx={r}
            fill={color}
            stroke={stroke}
            strokeWidth={sw}
          />
          <line
            x1={x}
            x2={x + w}
            y1={y + d * 0.38}
            y2={y + d * 0.38}
            stroke={stroke}
            strokeWidth={0.8}
            strokeOpacity={0.5}
          />
        </g>
      )
    }
    case 'roundTable':
      return (
        <g>
          <ellipse rx={w / 2} ry={d / 2} fill={color} stroke={stroke} strokeWidth={sw} />
          <ellipse rx={w / 2 - 4} ry={d / 2 - 4} fill="none" stroke={light} strokeWidth={1} />
        </g>
      )
    case 'table':
    case 'coffeeTable':
    case 'desk':
      return (
        <g>
          <rect
            x={x}
            y={y}
            width={w}
            height={d}
            rx={shape === 'coffeeTable' ? r * 2 : r / 2}
            fill={color}
            stroke={stroke}
            strokeWidth={sw}
          />
          <rect
            x={x + 4}
            y={y + 4}
            width={Math.max(0, w - 8)}
            height={Math.max(0, d - 8)}
            rx={r / 2}
            fill="none"
            stroke={light}
            strokeWidth={1}
          />
          {shape === 'desk' && (
            <line
              x1={x + 3}
              x2={x + w - 3}
              y1={y + d - 3}
              y2={y + d - 3}
              stroke={stroke}
              strokeWidth={0.8}
              strokeOpacity={0.5}
            />
          )}
        </g>
      )
    case 'chair': {
      const back = Math.max(2, d * 0.18)
      return (
        <g>
          <rect
            x={x + w * 0.05}
            y={y + back * 0.6}
            width={w * 0.9}
            height={d - back * 0.6}
            rx={r * 1.5}
            fill={color}
            stroke={stroke}
            strokeWidth={sw}
          />
          <rect
            x={x}
            y={y}
            width={w}
            height={back}
            rx={back / 2}
            fill={dark}
            stroke={stroke}
            strokeWidth={sw}
          />
        </g>
      )
    }
    case 'rug':
      return (
        <g>
          <rect
            x={x}
            y={y}
            width={w}
            height={d}
            fill={color}
            fillOpacity={0.75}
            stroke={stroke}
            strokeOpacity={0.5}
            strokeWidth={sw}
          />
          <rect
            x={x + 6}
            y={y + 6}
            width={Math.max(0, w - 12)}
            height={Math.max(0, d - 12)}
            fill="none"
            stroke={stroke}
            strokeOpacity={0.35}
            strokeDasharray="4 3"
          />
        </g>
      )
    case 'plant': {
      const rr = Math.min(w, d) / 2
      return (
        <g>
          <circle r={rr * 0.55} fill="#a8a29e" stroke="#57534e" strokeWidth={sw} />
          {[0, 60, 120, 180, 240, 300].map((a) => (
            <ellipse
              key={a}
              cx={0}
              cy={-rr * 0.5}
              rx={rr * 0.28}
              ry={rr * 0.5}
              transform={`rotate(${a})`}
              fill={color}
              fillOpacity={0.85}
              stroke={stroke}
              strokeWidth={0.8}
            />
          ))}
        </g>
      )
    }
    case 'floorLamp': {
      const rr = Math.min(w, d) / 2
      return (
        <g>
          <circle r={rr} fill={color} fillOpacity={0.55} stroke={stroke} strokeWidth={sw} />
          <circle r={rr * 0.3} fill={stroke} />
        </g>
      )
    }
    default:
      return (
        <rect
          x={x}
          y={y}
          width={w}
          height={d}
          rx={r / 2}
          fill={color}
          stroke={stroke}
          strokeWidth={sw}
        />
      )
  }
}
