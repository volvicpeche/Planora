import { useTranslation } from 'react-i18next'
import { getActiveWall, selectionScope, useEditorStore } from '../../../state/editorStore'
import { ItemInspector } from './ItemInspector'
import { MultiInspector } from './MultiInspector'
import { WallInspector } from './WallInspector'
import { FloorItemInspector, FloorMultiInspector } from '../room/FloorItemInspector'
import { PartitionInspector } from '../room/PartitionInspector'
import { RoomInspector } from '../room/RoomInspector'

export function InspectorPanel() {
  const { t } = useTranslation()
  const project = useEditorStore((s) => s.project)
  const wall = useEditorStore((s) => getActiveWall(s))
  const selection = useEditorStore((s) => s.selection)
  const scope = useEditorStore((s) => selectionScope(s))
  if (!project || !wall) return null
  if (scope === 'room') {
    const { room } = project
    const floor = room ? room.items.filter((it) => selection.includes(it.id)) : []
    const parts = room ? room.partitions.filter((pt) => selection.includes(pt.id)) : []
    const wallItems = project.walls.flatMap((w) =>
      w.items.filter((it) => selection.includes(it.id)).map((it) => ({ wall: w, item: it })),
    )
    const count = floor.length + parts.length + wallItems.length
    const single = count === 1 ? (floor[0] ?? parts[0] ?? wallItems[0]?.item) : undefined
    return (
      <div className="flex h-full flex-col">
        <h2 className="border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-900">
          {count === 0 ? t('room.title') : single ? single.name : t('inspector.selection')}
        </h2>
        <div className="flex-1 overflow-y-auto">
          {!room && <p className="p-4 text-sm text-slate-500">{t('room.noRoomInspector')}</p>}
          {room && count === 0 && <RoomInspector project={project} room={room} />}
          {count === 1 && floor[0] && (
            <FloorItemInspector item={floor[0]} unit={project.settings.unit} />
          )}
          {count === 1 && parts[0] && room && (
            <PartitionInspector part={parts[0]} room={room} unit={project.settings.unit} />
          )}
          {count === 1 && wallItems[0] && (
            <ItemInspector
              item={wallItems[0].item}
              wall={wallItems[0].wall}
              unit={project.settings.unit}
            />
          )}
          {count > 1 && <FloorMultiInspector count={count} />}
        </div>
      </div>
    )
  }
  const items = wall.items.filter((it) => selection.includes(it.id))

  return (
    <div className="flex h-full flex-col">
      <h2 className="border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-900">
        {items.length === 0
          ? t('inspector.title')
          : items.length === 1
            ? items[0]!.name
            : t('inspector.selection')}
      </h2>
      <div className="flex-1 overflow-y-auto">
        {items.length === 0 && <WallInspector project={project} wall={wall} />}
        {items.length === 1 && (
          <ItemInspector item={items[0]!} wall={wall} unit={project.settings.unit} />
        )}
        {items.length > 1 && <MultiInspector items={items} />}
      </div>
    </div>
  )
}
