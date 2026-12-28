import { useTranslation } from 'react-i18next'
import { LIMITS, type Project, type Wall } from '../../../domain/schema'
import { setWallSize } from '../../../state/commands'
import { updateRoom } from '../../../state/roomCommands'
import { NumberField } from '../../../ui/NumberField'
import { Section } from '../../../ui/Section'
import { SurfaceSections } from '../../materials/SurfaceSections'
import { DisplaySection } from './DisplaySection'
import { ObjectList } from './ObjectList'
import { ProblemsList } from './ProblemsList'
import { ShortcutsHelp } from './ShortcutsHelp'

export function WallInspector({ project, wall }: { project: Project; wall: Wall }) {
  const { t } = useTranslation()
  const { settings } = project
  return (
    <>
      <Section title={t('inspector.wall')}>
        <div className="grid grid-cols-2 gap-2">
          <NumberField
            label={t('inspector.width')}
            value={wall.width}
            unit={settings.unit}
            min={LIMITS.wallWidth.min}
            disabled={Boolean(project.room)}
            hint={project.room ? t('room.widthFromRoom') : undefined}
            onCommit={(width) => setWallSize({ width })}
          />
          <NumberField
            label={t('inspector.height')}
            value={wall.height}
            unit={settings.unit}
            min={LIMITS.wallHeight.min}
            onCommit={(height) => (project.room ? updateRoom({ height }) : setWallSize({ height }))}
          />
        </div>
        <p className="mt-2 text-[11px] text-slate-400">
          {project.room ? t('room.wallInRoomHint') : t('inspector.wallHint')}
        </p>
      </Section>
      <ProblemsList wall={wall} />
      <ObjectList wall={wall} />
      <SurfaceSections project={project} wall={wall} />
      <DisplaySection settings={settings} />
      <ShortcutsHelp />
    </>
  )
}
