import { Search, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BUILTIN_CATALOG, CATALOG_KINDS, type CatalogEntry } from '../../../catalog/builtin'
import type { Item } from '../../../domain/schema'
import { formatNumber } from '../../../domain/units'
import type { CustomCatalogEntry } from '../../../catalog/custom'
import { useCatalogRepository } from '../../../persistence/repositoryContext'
import { deleteCustomEntry, useCatalogStore } from '../../../state/catalogStore'
import { addFromCatalog } from '../../../state/commands'
import { toast } from '../../../ui/toastStore'
import { selectionScope, useEditorStore } from '../../../state/editorStore'
import { CATALOG_DRAG_TYPE } from '../canvas/dom'
import { ItemFront } from '../canvas/shapes/ItemFront'
import { FloorLibrary } from '../room/FloorLibrary'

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
  const custom = useCatalogStore((s) => s.custom)
  const catalogRepo = useCatalogRepository()
  const roomView = useEditorStore((s) => selectionScope(s) === 'room')
  const hasRoom = useEditorStore((s) => Boolean(s.project?.room))
  const matchesName = useMemo(() => {
    const q = normalize(query.trim())
    return (name: string) => !q || normalize(name).includes(q)
  }, [query])

  const nameOf = (entry: CatalogEntry | CustomCatalogEntry) =>
    'name' in entry ? entry.name : t(`catalog.${entry.id}`)

  const groups = useMemo(() => {
    const q = normalize(query.trim())
    const matches = (e: CatalogEntry | CustomCatalogEntry) =>
      !q || normalize('name' in e ? e.name : t(`catalog.${e.id}`)).includes(q)
    const builtin = CATALOG_KINDS.map((kind) => ({
      key: kind as string,
      title: t(`kinds.${kind}`),
      custom: false,
      entries: BUILTIN_CATALOG.filter((e) => e.kind === kind && matches(e)) as Array<
        CatalogEntry | CustomCatalogEntry
      >,
    }))
    const mine = {
      key: 'custom',
      title: t('library.mine'),
      custom: true,
      entries: custom.filter(matches) as Array<CatalogEntry | CustomCatalogEntry>,
    }
    return [mine, ...builtin].filter((g) => g.entries.length > 0)
  }, [query, t, custom])

  const remove = (entry: CustomCatalogEntry) => {
    deleteCustomEntry(catalogRepo, entry.id)
      .then(() => toast(t('library.removed', { name: entry.name })))
      .catch(() => toast(t('library.saveError'), 'error'))
  }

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
        <p className="mt-2 text-[11px] leading-snug text-slate-400">
          {roomView ? t('room.libraryHint') : t('library.hint')}
        </p>
      </div>
      <div className="flex-1 overflow-y-auto px-3 pb-4">
        {roomView && hasRoom && <FloorLibrary matches={matchesName} />}
        {roomView && !hasRoom && (
          <p className="mt-4 text-sm text-slate-500">{t('room.libraryNoRoom')}</p>
        )}
        {!roomView && groups.length === 0 && (
          <p className="mt-4 text-sm text-slate-500">{t('library.noResults')}</p>
        )}
        {!roomView &&
          groups.map((group) => (
            <section key={group.key} className="mt-3">
              <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {group.title}
              </h3>
              <ul className="grid grid-cols-2 gap-1.5">
                {group.entries.map((entry) => {
                  const name = nameOf(entry)
                  const size = `${formatNumber(entry.w, unit, i18n.language)} × ${entry.fullHeight ? '↕' : formatNumber(entry.h, unit, i18n.language)}`
                  return (
                    <li key={entry.id} className="relative">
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
                      {group.custom && 'name' in entry && (
                        <button
                          type="button"
                          aria-label={t('library.remove', { name })}
                          title={t('library.remove', { name })}
                          onClick={() => remove(entry)}
                          className="absolute right-1 top-1 rounded p-0.5 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <X size={12} />
                        </button>
                      )}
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

function Preview({ entry }: { entry: CatalogEntry | CustomCatalogEntry }) {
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
