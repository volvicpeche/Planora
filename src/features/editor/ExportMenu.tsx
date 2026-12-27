import { Braces, ChevronDown, Download, FileImage, Hammer, Image, Printer } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { downloadProjectJson } from '../../persistence/fileIO'
import { getActiveWall, useEditorStore } from '../../state/editorStore'
import { Button } from '../../ui/Button'
import { Menu } from '../../ui/Menu'
import { toast } from '../../ui/toastStore'

const CutListDialog = lazy(() =>
  import('./CutListDialog').then((m) => ({ default: m.CutListDialog })),
)

export function ExportMenu() {
  const { t, i18n } = useTranslation()
  const project = useEditorStore((s) => s.project)
  const [listsOpen, setListsOpen] = useState(false)

  const drawing = async () => {
    const { project, view } = useEditorStore.getState()
    const wall = getActiveWall()
    if (!project || !wall) return null
    const mod = await import('./export/exportDrawing')
    const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'long' }).format(new Date())
    // The 3D view exports the floor plan for now; a 3D image comes later.
    const roomPlan = view !== 'wall' && Boolean(project.room)
    const text = {
      title: project.name,
      subtitle: t(roomPlan ? 'export.roomSubtitle' : 'export.subtitle', { date }),
      footer: t('export.footer'),
    }
    // The room view exports the floor plan; the wall view exports the open wall.
    const result =
      roomPlan && project.room
        ? mod.renderRoomSvg(project, project.room, text)
        : mod.renderDrawingSvg(project, wall, text)
    return { project, mod, result }
  }

  const run = (fn: () => Promise<void>) => () => {
    fn().catch((err: unknown) => {
      console.error(err)
      toast(t('export.error'), 'error')
    })
  }

  return (
    <>
      <Menu
        trigger={({ open, toggle }) => (
          <Button
            size="sm"
            icon={<Download size={16} />}
            aria-expanded={open}
            aria-haspopup="menu"
            onClick={toggle}
          >
            <span className="hidden sm:inline">{t('editor.export')}</span>
            <ChevronDown size={14} />
          </Button>
        )}
        items={[
          {
            label: t('export.png'),
            description: t('export.pngHint'),
            icon: <Image size={16} />,
            onSelect: run(async () => {
              const d = await drawing()
              if (d) await d.mod.downloadPng(d.project, d.result)
            }),
          },
          {
            label: t('export.svg'),
            description: t('export.svgHint'),
            icon: <FileImage size={16} />,
            onSelect: run(async () => {
              const d = await drawing()
              if (d) d.mod.downloadSvg(d.project, d.result.svg)
            }),
          },
          {
            label: t('export.print'),
            description: t('export.printHint'),
            icon: <Printer size={16} />,
            onSelect: run(async () => {
              const d = await drawing()
              if (d) d.mod.printDrawing(d.project.name, d.result.svg)
            }),
          },
          {
            label: t('export.lists'),
            description: t('export.listsHint'),
            icon: <Hammer size={16} />,
            onSelect: () => setListsOpen(true),
          },
          {
            label: t('export.json'),
            description: t('export.jsonHint'),
            icon: <Braces size={16} />,
            onSelect: () => {
              const { project } = useEditorStore.getState()
              if (project) downloadProjectJson(project)
            },
          },
        ]}
      />
      {listsOpen && project && (
        <Suspense fallback={null}>
          <CutListDialog project={project} onClose={() => setListsOpen(false)} />
        </Suspense>
      )}
    </>
  )
}
