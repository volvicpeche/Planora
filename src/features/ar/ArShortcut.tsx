import { Smartphone } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { setView } from '../../state/editorStore'
import { Button } from '../../ui/Button'
import { setArOpen } from '../editor/view3d/view3dStore'

/** On small screens, the 2D views also offer augmented reality, which opens in the 3D view. */
export function ArShortcut() {
  const { t } = useTranslation()
  return (
    <Button
      size="sm"
      icon={<Smartphone size={15} />}
      onClick={() => {
        setArOpen(true)
        setView('3d')
      }}
      className="absolute left-1/2 top-2 -translate-x-1/2 whitespace-nowrap shadow-sm lg:hidden"
    >
      {t('ar.action')}
    </Button>
  )
}
