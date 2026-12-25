import { downloadBlob } from '../../../persistence/fileIO'
import { escapeHtml, printHtml } from './printHtml'

export interface Table {
  title: string
  headers: string[]
  rows: string[][]
  /** Columns aligned to the right (numbers). */
  numeric: number[]
  note?: string
}

/**
 * CSV text. French spreadsheets expect semicolons, since the comma is their decimal sign.
 * Names come from users and imported files: one that starts like a formula is kept as text.
 */
export function toCsv(table: Pick<Table, 'headers' | 'rows'>, language: string): string {
  const separator = language.startsWith('fr') ? ';' : ','
  const cell = (text: string) => {
    const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
    return /[",;\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
  }
  return [table.headers, ...table.rows].map((r) => r.map(cell).join(separator)).join('\r\n')
}

export function downloadCsv(filename: string, table: Table, language: string): void {
  // The mark at the start makes Excel read accents correctly.
  const text = `\ufeff${toCsv(table, language)}\r\n`
  downloadBlob(filename, new Blob([text], { type: 'text/csv;charset=utf-8' }))
}

const CSS = `@page{margin:12mm}
body{margin:0;font:11px Inter,system-ui,'Segoe UI',Roboto,sans-serif;color:#0f172a}
h1{font-size:18px;margin:0}
h2{font-size:14px;margin:18px 0 6px}
p{margin:4px 0;color:#475569}
table{width:100%;border-collapse:collapse}
thead{display:table-header-group}
tr{break-inside:avoid}
th,td{padding:4px 6px;border-bottom:1px solid #cbd5e1;text-align:left;vertical-align:top}
th{font-size:10px;color:#475569}
.n{text-align:right;white-space:nowrap}`

export function tablesHtml(title: string, subtitle: string, tables: Table[]): string {
  const row = (table: Table, cells: string[], tag: 'th' | 'td') =>
    `<tr>${cells
      .map((c, i) => {
        const cls = table.numeric.includes(i) ? ' class="n"' : ''
        return `<${tag}${cls}>${escapeHtml(c)}</${tag}>`
      })
      .join('')}</tr>`
  const sections = tables.map(
    (table) =>
      `<h2>${escapeHtml(table.title)}</h2>` +
      `<table><thead>${row(table, table.headers, 'th')}</thead>` +
      `<tbody>${table.rows.map((r) => row(table, r, 'td')).join('')}</tbody></table>` +
      (table.note ? `<p>${escapeHtml(table.note)}</p>` : ''),
  )
  return `<h1>${escapeHtml(title)}</h1><p>${escapeHtml(subtitle)}</p>${sections.join('')}`
}

export function printTables(title: string, subtitle: string, tables: Table[]): void {
  printHtml(title, CSS, tablesHtml(title, subtitle, tables))
}
