import { useTranslation } from 'react-i18next'
import { getActiveWall, useEditorStore } from '../../../state/editorStore'
import { ItemInspector } from './ItemInspector'
import { MultiInspector } from './MultiInspector'
import { WallInspector } from './WallInspector'

export function InspectorPanel() {
  const { t } = useTranslation()
  const project = useEditorStore((s) => s.project)
  const wall = useEditorStore((s) => getActiveWall(s))
  const selection = useEditorStore((s) => s.selection)
  if (!project || !wall) return null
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
