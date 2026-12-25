import { expect, it } from 'vitest'
import { tablesHtml, toCsv } from './tables'

it('writes CSV for each language and keeps names from being read as formulas', () => {
  const table = {
    headers: ['Name', 'Width'],
    rows: [
      ['=1+1', '864'],
      ['A "b"; c, d', '34.02'],
    ],
  }
  expect(toCsv(table, 'en').split('\r\n')).toEqual([
    'Name,Width',
    "'=1+1,864",
    '"A ""b""; c, d",34.02',
  ])
  expect(toCsv(table, 'fr').split('\r\n')[0]).toBe('Name;Width')
})

it('escapes names in the printed page', () => {
  const html = tablesHtml('<b>', 's', [
    { title: 't', headers: ['h'], rows: [['<img src=x>']], numeric: [] },
  ])
  expect(html).not.toContain('<img')
  expect(html).toContain('<h1>&lt;b&gt;</h1>')
})
