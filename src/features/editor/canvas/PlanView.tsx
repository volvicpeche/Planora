import { useTranslation } from 'react-i18next'
import type { Item, Unit, Wall } from '../../../domain/schema'
import { formatLength } from '../../../domain/units'
import { PALETTE } from './colors'
import { DimH, DimV } from './Dimensions'
import { ItemPlan } from './shapes/ItemPlan'
import { planRect } from './screenRects'
import { frontX, planWallY, planY, type Viewport } from './viewport'

/** Finishes first, then items further from the wall on top. */
function drawOrder(items: readonly Item[]): Item[] {
  return [...items].sort((a, b) => {
    const fa = a.kind === 'finish' ? 0 : 1
    const fb = b.kind === 'finish' ? 0 : 1
    return fa - fb || a.z - b.z
  })
}

interface Props {
  wall: Wall
  viewport: Viewport
  depth: number
  selection: ReadonlySet<string>
  colliding: ReadonlySet<string>
  showDimensions: boolean
  unit: Unit
}

export function PlanView({
  wall,
  viewport: v,
  depth,
  selection,
  colliding,
  showDimensions,
  unit,
}: Props) {
  const { t, i18n } = useTranslation()
  const fmt = (cm: number) => formatLength(cm, unit, i18n.language)
  const left = frontX(v, 0)
  const right = frontX(v, wall.width)
  const wallY = planWallY(v, wall)
  const bottom = planY(v, wall, depth)
  const thickness = Math.max(6, 12 * v.scale)
  const selected = wall.items.filter((it) => selection.has(it.id))

  return (
    <g>
      <text
        x={left}
        y={wallY - thickness - 30}
        fontSize={12}
        fontWeight={700}
        fill={PALETTE.ink}
        letterSpacing={0.5}
      >
        {t('canvas.topView').toUpperCase()}
      </text>
      {/* Floor area in front of the wall */}
      <rect
        x={left}
        y={wallY}
        width={right - left}
        height={bottom - wallY}
        fill="#ffffff"
        stroke="#e2e8f0"
        strokeDasharray="4 4"
      />
      {/* Wall */}
      <rect
        x={left - thickness}
        y={wallY - thickness}
        width={right - left + thickness * 2}
        height={thickness}
        fill="url(#wall-hatch)"
        stroke="#475569"
        strokeWidth={1}
      />

      {drawOrder(wall.items).map((it) => (
        <g
          key={it.id}
          data-item-id={it.id}
          data-view="plan"
          style={{ cursor: it.locked ? 'default' : 'move' }}
        >
          <title>{`${it.name} — ${t('inspector.depth')} ${fmt(it.d)}`}</title>
          <ItemPlan item={it} rect={planRect(v, wall, it)} />
        </g>
      ))}

      {wall.items.map((it) => {
        const isSel = selection.has(it.id)
        if (!isSel && !colliding.has(it.id)) return null
        const r = planRect(v, wall, it)
        return (
          <rect
            key={`o-${it.id}`}
            x={r.x - 2}
            y={r.y - 2}
            width={r.w + 4}
            height={Math.max(2, r.h) + 4}
            fill="none"
            stroke={isSel ? PALETTE.selection : PALETTE.collision}
            strokeWidth={1.5}
            pointerEvents="none"
          />
        )
      })}

      {showDimensions && (
        <g>
          <DimH
            x1={left}
            x2={right}
            y={bottom + 26}
            label={fmt(wall.width)}
            color={PALETTE.dimensionStrong}
          />
          {selected.map((it) => {
            const r = planRect(v, wall, it)
            return (
              <g key={`d-${it.id}`}>
                <DimV
                  x={r.x + r.w + 14}
                  y1={r.y}
                  y2={r.y + r.h}
                  label={fmt(it.d)}
                  color={PALETTE.measure}
                />
                {it.z > 0.05 && (
                  <DimV
                    x={r.x - 12}
                    y1={wallY}
                    y2={r.y}
                    label={fmt(it.z)}
                    color={PALETTE.selection}
                  />
                )}
              </g>
            )
          })}
        </g>
      )}
    </g>
  )
}
