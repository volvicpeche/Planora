import { FileSpreadsheet, Printer, TriangleAlert } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
  BACK_THICKNESSES,
  BOARD_THICKNESSES,
  boardAreas,
  boardRows,
  cabinetParts,
  exceedsSheet,
  HARDWARE,
  hardwareCounts,
  isCabinet,
  isUsuallyThere,
  SHEET,
  shoppingRows,
  type BoardRow,
  type Boards,
} from '../../domain/cutList'
import { findPreset } from '../../domain/materials'
import type { Project } from '../../domain/schema'
import { readBoards, saveBoards } from '../../persistence/browserStorage'
import { slugify } from '../../persistence/fileIO'
import { Button } from '../../ui/Button'
import { Dialog } from '../../ui/Dialog'
import { downloadCsv, printTables, type Table } from './export/tables'

const CELL = 'px-2 py-1.5 align-top'
const NUMBER = `${CELL} text-right tabular-nums whitespace-nowrap`

/** Boards to cut for the plan's cabinets, and what is left to buy. */
export function CutListDialog({ project, onClose }: { project: Project; onClose: () => void }) {
  const { t, i18n } = useTranslation()
  const inches = project.settings.unit === 'in'
  const unit = inches ? 'in' : 'mm'
  const [boards, setBoards] = useState<Boards>(readBoards)
  const cabinets = project.walls.flatMap((w) => w.items).filter(isCabinet)
  const [built, setBuilt] = useState<ReadonlySet<string>>(
    () => new Set(cabinets.filter((c) => !isUsuallyThere(c.kind)).map((c) => c.id)),
  )
  /** Lines whose box was changed from its default. */
  const [flipped, setFlipped] = useState<ReadonlySet<string>>(new Set())

  const toBuild = cabinets.filter((c) => built.has(c.id))
  const tooSmall = toBuild.filter((c) => cabinetParts(c, boards).length === 0)
  const cut = boardRows(toBuild, boards)
  const hardware = hardwareCounts(toBuild, boards)
  const things = shoppingRows(project, built)
  const isBought = (row: (typeof things)[number]) =>
    flipped.has(row.key) === isUsuallyThere(row.kind)

  const number = new Intl.NumberFormat(i18n.language, {
    maximumFractionDigits: 2,
    useGrouping: false,
  })
  const size = (mm: number) => (inches ? number.format(mm / 25.4) : String(mm))
  const sizeWithUnit = (mm: number) => (inches ? `${size(mm)}″` : `${mm} mm`)
  const nameOf = (name: string) => name.trim() || t('cutList.unnamed')
  const usesOf = (row: BoardRow) =>
    row.uses
      .map((u) =>
        t('cutList.use', {
          cabinet: nameOf(u.cabinet),
          n: u.count,
          part: t(`cutList.parts.${u.role}`),
        }),
      )
      .join(' · ')
  const colourOf = ({ color, material }: BoardRow) => {
    if (!color) return ''
    const preset = findPreset({ color, material })
    return preset ? t(`finishes.${preset.id}`) : color
  }
  const areas = boardAreas(cut)
    .map((a) =>
      t('cutList.area', { area: number.format(a.area), thickness: sizeWithUnit(a.thickness) }),
    )
    .join(' · ')

  const changeBoards = (next: Boards) => {
    setBoards(next)
    saveBoards(next)
  }
  const toggle = (set: ReadonlySet<string>, key: string) => {
    const next = new Set(set)
    if (!next.delete(key)) next.add(key)
    return next
  }

  const cutTable = (): Table => ({
    title: t('cutList.boards'),
    headers: [
      t('cutList.quantity'),
      t('cutList.length', { unit }),
      t('cutList.width', { unit }),
      t('cutList.thickness', { unit }),
      t('cutList.colour'),
      t('cutList.usedFor'),
    ],
    rows: cut.map((r) => [
      String(r.count),
      size(r.length),
      size(r.width),
      size(r.thickness),
      colourOf(r),
      usesOf(r),
    ]),
    numeric: [0, 1, 2, 3],
    note: `${areas}. ${t('cutList.method')}`,
  })
  const shoppingTable = (): Table => ({
    title: t('cutList.shopping'),
    headers: [
      t('cutList.quantity'),
      t('cutList.object'),
      t('cutList.width', { unit }),
      t('cutList.height', { unit }),
      t('cutList.depth', { unit }),
    ],
    rows: [
      ...things
        .filter(isBought)
        .map((r) => [String(r.count), nameOf(r.name), size(r.w), size(r.h), size(r.d)]),
      ...HARDWARE.filter((k) => hardware[k] > 0).map((k) => [
        String(hardware[k]),
        t(`cutList.hardware.${k}`),
        '',
        '',
        '',
      ]),
    ],
    numeric: [0, 2, 3, 4],
  })
  const file = slugify(project.name)
  const shopping = shoppingTable()

  return (
    <Dialog
      open
      wide
      title={t('cutList.title')}
      onClose={onClose}
      footer={
        <>
          <Button
            icon={<FileSpreadsheet size={16} />}
            disabled={cut.length === 0}
            onClick={() =>
              downloadCsv(`${file}-${t('cutList.cutFile')}.csv`, cutTable(), i18n.language)
            }
          >
            {t('cutList.cutCsv')}
          </Button>
          <Button
            icon={<FileSpreadsheet size={16} />}
            disabled={shopping.rows.length === 0}
            onClick={() =>
              downloadCsv(`${file}-${t('cutList.shoppingFile')}.csv`, shopping, i18n.language)
            }
          >
            {t('cutList.shoppingCsv')}
          </Button>
          <Button
            variant="primary"
            icon={<Printer size={16} />}
            disabled={cut.length === 0 && shopping.rows.length === 0}
            onClick={() =>
              printTables(
                project.name,
                new Intl.DateTimeFormat(i18n.language, { dateStyle: 'long' }).format(new Date()),
                [cutTable(), shopping].filter((table) => table.rows.length > 0),
              )
            }
          >
            {t('cutList.print')}
          </Button>
        </>
      }
    >
      <div className="space-y-6 text-sm text-slate-700">
        <section className="space-y-3">
          <h3 className="font-semibold text-slate-900">{t('cutList.boards')}</h3>
          {cabinets.length === 0 ? (
            <p>{t('cutList.noCabinets')}</p>
          ) : (
            <>
              <p className="text-slate-500">{t('cutList.pick')}</p>
              <ul className="flex flex-wrap gap-x-5 gap-y-1.5">
                {cabinets.map((c) => (
                  <li key={c.id}>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={built.has(c.id)}
                        onChange={() => setBuilt((s) => toggle(s, c.id))}
                      />
                      <span>
                        {nameOf(c.name)}{' '}
                        <span className="tabular-nums text-slate-500">
                          {[c.w, c.h, c.d].map((v) => size(Math.round(v * 10))).join(' × ')} {unit}
                        </span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-4">
                <ThicknessSelect
                  label={t('cutList.boardThickness')}
                  value={boards.board}
                  options={BOARD_THICKNESSES}
                  text={sizeWithUnit}
                  onChange={(board) => changeBoards({ ...boards, board })}
                />
                <ThicknessSelect
                  label={t('cutList.backThickness')}
                  value={boards.back}
                  options={BACK_THICKNESSES}
                  text={(mm) => (mm === 0 ? t('cutList.noBack') : sizeWithUnit(mm))}
                  onChange={(back) => changeBoards({ ...boards, back })}
                />
              </div>
            </>
          )}
          {tooSmall.length > 0 && (
            <Warning>
              {t('cutList.tooSmall', { names: tooSmall.map((c) => nameOf(c.name)).join(', ') })}
            </Warning>
          )}
          {cut.some(exceedsSheet) && (
            <Warning>
              {t('cutList.oversized', {
                sheet: `${size(SHEET.length)} × ${size(SHEET.width)} ${unit}`,
              })}
            </Warning>
          )}
          {cut.length > 0 && (
            <>
              <div className="overflow-x-auto">
                <table aria-label={t('cutList.boards')} className="w-full text-left text-xs">
                  <thead className="border-b border-slate-300 text-slate-500">
                    <tr>
                      <th className={NUMBER}>{t('cutList.quantity')}</th>
                      <th className={NUMBER}>{t('cutList.length', { unit })}</th>
                      <th className={NUMBER}>{t('cutList.width', { unit })}</th>
                      <th className={NUMBER}>{t('cutList.thickness', { unit })}</th>
                      <th className={CELL}>{t('cutList.usedFor')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {cut.map((r) => (
                      <tr key={r.key}>
                        <td className={`${NUMBER} font-semibold text-slate-900`}>{r.count}</td>
                        <td className={NUMBER}>
                          {exceedsSheet(r) && (
                            <TriangleAlert
                              size={12}
                              className="mr-1 inline text-amber-600"
                              aria-label={t('cutList.oversizedRow')}
                            />
                          )}
                          {size(r.length)}
                        </td>
                        <td className={NUMBER}>{size(r.width)}</td>
                        <td className={NUMBER}>{size(r.thickness)}</td>
                        <td className={CELL}>
                          {r.color && (
                            <span
                              title={colourOf(r)}
                              className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm border border-slate-300"
                              style={{ background: r.color }}
                            />
                          )}
                          {usesOf(r)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-slate-500">
                {areas}. {t('cutList.method')}
              </p>
            </>
          )}
        </section>

        <section className="space-y-3">
          <h3 className="font-semibold text-slate-900">{t('cutList.shopping')}</h3>
          {things.length === 0 && shopping.rows.length === 0 ? (
            <p>{t('cutList.nothingToBuy')}</p>
          ) : (
            <>
              <p className="text-slate-500">{t('cutList.shoppingHint')}</p>
              <ul aria-label={t('cutList.shopping')} className="divide-y divide-slate-100">
                {things.map((r) => (
                  <li key={r.key}>
                    <label className="flex items-center gap-3 py-1.5">
                      <input
                        type="checkbox"
                        checked={isBought(r)}
                        onChange={() => setFlipped((s) => toggle(s, r.key))}
                      />
                      <span className="w-8 text-right font-semibold tabular-nums text-slate-900">
                        {r.count} ×
                      </span>
                      <span className="min-w-0 flex-1 truncate">{nameOf(r.name)}</span>
                      <span className="text-xs tabular-nums text-slate-500">
                        {[r.w, r.h, r.d].map(size).join(' × ')} {unit}
                      </span>
                    </label>
                  </li>
                ))}
                {HARDWARE.filter((k) => hardware[k] > 0).map((k) => (
                  <li key={k} className="flex items-center gap-3 py-1.5 pl-[25px]">
                    <span className="w-8 text-right font-semibold tabular-nums text-slate-900">
                      {hardware[k]} ×
                    </span>
                    <span>{t(`cutList.hardware.${k}`)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </Dialog>
  )
}

function Warning({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
      <TriangleAlert size={14} className="mt-px shrink-0" />
      <span>{children}</span>
    </p>
  )
}

function ThicknessSelect({
  label,
  value,
  options,
  text,
  onChange,
}: {
  label: string
  value: number
  options: readonly number[]
  text: (mm: number) => string
  onChange: (mm: number) => void
}) {
  return (
    <label className="text-xs font-medium text-slate-500">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="ml-2 rounded-md border border-slate-300 bg-white px-2 py-1 text-sm text-slate-800"
      >
        {options.map((mm) => (
          <option key={mm} value={mm}>
            {text(mm)}
          </option>
        ))}
      </select>
    </label>
  )
}
