import { Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BUILTIN_CATALOG, CATALOG_KINDS, type CatalogEntry } from '../../../catalog/builtin'
import type { Item } from '../../../domain/schema'
import { formatNumber } from '../../../domain/units'
import { addFromCatalog } from '../../../state/commands'
import { useEditorStore } from '../../../state/editorStore'
import { CATALOG_DRAG_TYPE } from '../canvas/dom'
import { ItemFront } from '../canvas/shapes/ItemFront'

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

export function LibraryPanel() {
  const { t, i18n } = useTranslation()
  const [query, setQuery] = useState('')
  const unit = useEditorStore((s) => s.project?.settings.unit ?? 'cm')

  const groups = useMemo(() => {
    const q = normalize(query.trim())
    return CATALOG_KINDS.map((kind) => ({
      kind,
      entries: BUILTIN_CATALOG.filter(
        (e) => e.kind === kind && (!q || normalize(t(`catalog.${e.id}`)).includes(q)),
      ),
    })).filter((g) => g.entries.length > 0)
  }, [query, t])

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-slate-100 p-3">
        <h2 className="mb-2 text-sm font-semibold text-slate-900">{t('library.title')}</h2>
        <div className="relative">
          <Search
            size={15}
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('library.search')}
            aria-label={t('library.search')}
            className="w-full rounded-lg border border-slate-300 py-1.5 pl-8 pr-2 text-sm"
          />
        </div>
        <p className="mt-2 text-[11px] leading-snug text-slate-400">{t('library.hint')}</p>
      </div>
      <div className="flex-1 overflow-y-auto px-3 pb-4">
        {groups.length === 0 && (
          <p className="mt-4 text-sm text-slate-500">{t('library.noResults')}</p>
        )}
        {groups.map((group) => (
          <section key={group.kind} className="mt-3">
            <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {t(`kinds.${group.kind}`)}
            </h3>
            <ul className="grid grid-cols-2 gap-1.5">
              {group.entries.map((entry) => {
                const name = t(`catalog.${entry.id}`)
                const size = `${formatNumber(entry.w, unit, i18n.language)} × ${entry.fullHeight ? '↕' : formatNumber(entry.h, unit, i18n.language)}`
                return (
                  <li key={entry.id}>
                    <button
                      type="button"
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData(CATALOG_DRAG_TYPE, entry.id)
                        e.dataTransfer.effectAllowed = 'copy'
                      }}
                      onClick={() => addFromCatalog(entry, name)}
                      title={t('library.addTitle', { name })}
                      className="flex w-full flex-col items-center gap-1 rounded-lg border border-slate-200 bg-white p-2 text-center transition hover:border-slate-400 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-blue-600"
                    >
                      <Preview entry={entry} />
                      <span className="line-clamp-2 text-xs font-medium leading-tight text-slate-800">
                        {name}
                      </span>
                      <span className="text-[10px] tabular-nums text-slate-400">{size}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}

const PREVIEW = { w: 64, h: 40, pad: 3 }

function Preview({ entry }: { entry: CatalogEntry }) {
  const h = entry.fullHeight ? 250 : entry.h
  const scale = Math.min((PREVIEW.w - PREVIEW.pad * 2) / entry.w, (PREVIEW.h - PREVIEW.pad * 2) / h)
  const w = entry.w * scale
  const hh = Math.max(2, h * scale)
  const item: Item = {
    id: entry.id,
    name: '',
    kind: entry.kind,
    shape: entry.shape,
    x: 0,
    y: 0,
    z: 0,
    w: entry.w,
    h,
    d: entry.d,
    color: entry.color,
    collides: entry.collides,
    locked: false,
  }
  return (
    <svg width={PREVIEW.w} height={PREVIEW.h} aria-hidden="true">
      <ItemFront
        item={item}
        rect={{ x: (PREVIEW.w - w) / 2, y: PREVIEW.h - PREVIEW.pad - hh, w, h: hh }}
        scale={scale}
        showLabel={false}
      />
    </svg>
  )
}
