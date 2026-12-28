import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { hasFronts } from '../../domain/furniture'
import { finishTargetOf } from '../../domain/materials'
import type { Item } from '../../domain/schema'
import { setFrontFinish, setSelectionFinish, updateItem } from '../../state/commands'
import { Button } from '../../ui/Button'
import { Segmented } from '../../ui/Segmented'
import { FinishPicker } from './FinishPicker'

/** Finish of the selected wall objects; cabinets have one for the body and one for the fronts. */
export function ObjectFinish({ items }: { items: readonly Item[] }) {
  const { t } = useTranslation()
  const [part, setPart] = useState<'body' | 'front'>('body')
  const single = items.length === 1 ? items[0]! : null
  const cabinets = items.filter(hasFronts)
  const onFronts = part === 'front' && cabinets.length > 0
  const targets = items.map((it) => finishTargetOf(it.shape)).filter((x) => x !== null)
  const front = single && (single.front ?? { color: single.color, material: single.material })
  return (
    <div className="space-y-3">
      {cabinets.length > 0 && (
        <Segmented
          label={t('fronts.label')}
          value={part}
          onChange={setPart}
          options={[
            { value: 'body', label: t('fronts.body') },
            { value: 'front', label: t('fronts.front') },
          ]}
        />
      )}
      {onFronts ? (
        <>
          <FinishPicker
            targets={['furniture']}
            value={front}
            onPick={setFrontFinish}
            onColor={front ? (color) => setFrontFinish({ ...front, color }) : undefined}
          />
          <Button
            size="sm"
            disabled={!cabinets.some((it) => it.front)}
            onClick={() => setFrontFinish(null)}
          >
            {t('fronts.same')}
          </Button>
        </>
      ) : (
        <FinishPicker
          targets={targets}
          value={single}
          onPick={setSelectionFinish}
          onColor={single ? (color) => updateItem(single.id, { color }) : undefined}
        />
      )}
    </div>
  )
}
