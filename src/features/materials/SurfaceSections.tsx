import { useTranslation } from 'react-i18next'
import { wallLetter } from '../../domain/room'
import { FLOOR_COLOR, WALL_COLOR } from '../../domain/scene3d'
import type { Project, Wall } from '../../domain/schema'
import { setFloorFinish, setWallFinish } from '../../state/commands'
import { Button } from '../../ui/Button'
import { Section } from '../../ui/Section'
import { FinishPicker } from './FinishPicker'

/** Finish of the active wall and of the floor. */
export function SurfaceSections({ project, wall }: { project: Project; wall: Wall }) {
  const { t } = useTranslation()
  const { finish } = wall
  const { floor } = project
  const several = project.walls.length > 1
  const letter = wallLetter(project.walls.indexOf(wall))
  return (
    <>
      <Section
        title={several ? t('surfaces.wallNamed', { letter }) : t('surfaces.wall')}
        action={finish && <Reset onClick={() => setWallFinish(null)} />}
      >
        <FinishPicker
          targets={['wall']}
          value={finish ?? { color: WALL_COLOR }}
          onPick={setWallFinish}
          onColor={(color) => setWallFinish({ ...finish, color })}
        />
        {several && (
          <Button size="sm" className="mt-2.5" onClick={() => setWallFinish(finish ?? null, 'all')}>
            {t('surfaces.allWalls')}
          </Button>
        )}
      </Section>
      <Section
        title={t('surfaces.floor')}
        action={floor && <Reset onClick={() => setFloorFinish(null)} />}
      >
        <FinishPicker
          targets={['floor']}
          value={floor ?? { color: FLOOR_COLOR }}
          onPick={setFloorFinish}
          onColor={(color) => setFloorFinish({ ...floor, color })}
        />
        <p className="mt-2 text-[11px] text-slate-400">{t('surfaces.hint')}</p>
      </Section>
    </>
  )
}

function Reset({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation()
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-[11px] font-medium text-blue-700 hover:underline"
    >
      {t('surfaces.reset')}
    </button>
  )
}
