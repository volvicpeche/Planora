import { Box, ScanLine } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LIMITS, type RoomShape, type Wall } from '../../../domain/schema'
import { createRoomForProject } from '../../../state/roomCommands'
import { useEditorStore } from '../../../state/editorStore'
import { Button } from '../../../ui/Button'
import { NumberField } from '../../../ui/NumberField'
import { Segmented } from '../../../ui/Segmented'

/** Shown in the room view of a single-wall project: builds a room around the current wall. */
export function CreateRoomPanel({ wall }: { wall: Wall }) {
  const { t } = useTranslation()
  const unit = useEditorStore((s) => s.project?.settings.unit ?? 'cm')
  const [shape, setShape] = useState<RoomShape>('rect')
  const [width, setWidth] = useState(Math.max(LIMITS.room.min, wall.width))
  const [depth, setDepth] = useState(400)
  const [height, setHeight] = useState(wall.height)

  return (
    <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-1 flex items-center gap-2 text-slate-900">
        <ScanLine size={18} />
        <h2 className="text-base font-semibold">{t('room.createTitle')}</h2>
      </div>
      <p className="mb-5 text-sm text-slate-500">{t('room.createText')}</p>
      <div className="space-y-4">
        <Segmented
          label={t('room.shape')}
          value={shape}
          onChange={setShape}
          options={[
            { value: 'rect', label: t('room.shapes.rect') },
            { value: 'l', label: t('room.shapes.l') },
          ]}
        />
        <div className="grid grid-cols-3 gap-2">
          <NumberField
            label={t('room.width')}
            value={width}
            unit={unit}
            min={LIMITS.room.min}
            onCommit={(v) => setWidth(Math.min(LIMITS.room.max, v))}
          />
          <NumberField
            label={t('room.depth')}
            value={depth}
            unit={unit}
            min={LIMITS.room.min}
            onCommit={(v) => setDepth(Math.min(LIMITS.room.max, v))}
          />
          <NumberField
            label={t('room.height')}
            value={height}
            unit={unit}
            min={LIMITS.wallHeight.min}
            onCommit={(v) => setHeight(Math.min(LIMITS.wallHeight.max, v))}
          />
        </div>
        <p className="text-xs text-slate-500">{t('room.createKeepsWall')}</p>
        <Button
          variant="primary"
          className="w-full"
          icon={<Box size={16} />}
          onClick={() => createRoomForProject({ shape, width, depth, height })}
        >
          {t('room.create')}
        </Button>
      </div>
    </div>
  )
}
