import { useTranslation } from 'react-i18next'
import { getActiveWall, useEditorStore } from '../../../state/editorStore'
import { ItemInspector } from './ItemInspector'
import { MultiInspector } from './MultiInspector'
import { WallInspector } from './WallInspector'
import { FloorItemInspector, FloorMultiInspector } from '../room/FloorItemInspector'
import { RoomInspector } from '../room/RoomInspector'

export function InspectorPanel() {
  const { t } = useTranslation()
  const project = useEditorStore((s) => s.project)
  const wall = useEditorStore((s) => getActiveWall(s))
  const selection = useEditorStore((s) => s.selection)
  const view = useEditorStore((s) => s.view)
  if (!project || !wall) return null
  if (view === 'room') {
    const { room } = project
    const floor = room ? room.items.filter((it) => selection.includes(it.id)) : []
    return (
      <div className="flex h-full flex-col">
        <h2 className="border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-900">
          {floor.length === 0
            ? t('room.title')
            : floor.length === 1
              ? floor[0]!.name
              : t('inspector.selection')}
        </h2>
        <div className="flex-1 overflow-y-auto">
          {!room && <p className="p-4 text-sm text-slate-500">{t('room.noRoomInspector')}</p>}
          {room && floor.length === 0 && <RoomInspector project={project} room={room} />}
          {floor.length === 1 && (
            <FloorItemInspector item={floor[0]!} unit={project.settings.unit} />
          )}
          {floor.length > 1 && <FloorMultiInspector items={floor} />}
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
