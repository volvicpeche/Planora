import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const box = {
  id: 'i1',
  name: 'Box',
  kind: 'furniture',
  shape: 'box',
  x: 100,
  y: 0,
  w: 150,
  h: 100,
  d: 40,
  color: '#ffffff',
  collides: true,
}

async function openPlan(page: Page, over: object = {}) {
  const plan = {
    schemaVersion: 4,
    id: 'p1',
    name: 'Plan',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    walls: [{ id: 'w1', name: '', width: 400, height: 250, items: [box] }],
    ...over,
  }
  await page.goto('/')
  await page.getByTestId('import-input').setInputFiles({
    name: 'plan.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(plan)),
  })
  await expect(page.getByRole('application')).toBeVisible()
}

async function exportAs(page: Page, format: RegExp) {
  await page.getByRole('button', { name: 'Export' }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('menuitem', { name: format }).click()
  return (await download).path()
}

test('exports valid images when names contain special characters', async ({ page }) => {
  const name = 'Salon\u00a0: TV & <son> \u0001'
  await openPlan(page, {
    name,
    walls: [{ id: 'w1', name: '', width: 400, height: 250, items: [{ ...box, name }] }],
  })
  const svg = await readFile(await exportAs(page, /SVG/), 'utf8')
  const parsed = await page.evaluate((text) => {
    const doc = new DOMParser().parseFromString(text, 'image/svg+xml')
    return {
      errors: doc.querySelectorAll('parsererror').length,
      text: doc.documentElement.textContent,
    }
  }, svg)
  expect(parsed.errors).toBe(0)
  expect(parsed.text).toContain('Salon\u00a0: TV & <son>')
  const png = await readFile(await exportAs(page, /PNG/))
  expect(png.length).toBeGreaterThan(10_000)
})

test('moves furniture on the grid of the room plan', async ({ page }) => {
  const item = { id: 'f1', name: 'T', shape: 'box', x: 313, y: 407, w: 100, d: 60, h: 40 }
  await openPlan(page, {
    settings: { gridCm: 10 },
    room: {
      shape: 'rect',
      width: 800,
      depth: 800,
      height: 250,
      items: [{ ...item, color: '#ff0000' }],
    },
  })
  const target = page.locator('[data-floor-id=f1]').first()
  const b = (await target.boundingBox())!
  const x = b.x + b.width / 2
  const y = b.y + b.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 37, y + 51, { steps: 5 })
  await page.mouse.up()
  const file = await readFile(await exportAs(page, /JSON/), 'utf8')
  const moved = JSON.parse(file).room.items[0]
  expect(moved.x).not.toBe(item.x)
  expect((moved.x - item.w / 2) % 10).toBeCloseTo(0)
  expect((moved.y - item.d / 2) % 10).toBeCloseTo(0)
})

test('keeps the name of a personal object dropped on the wall', async ({ page }) => {
  await openPlan(page)
  await page.locator('[data-view=front][data-item-id]').first().click()
  await page.getByRole('button', { name: 'Save to my objects' }).click()
  const entry = page.getByRole('complementary', { name: 'Objects' }).getByTitle(/Box/).first()
  await entry.dragTo(page.getByRole('application'))
  await expect(page.locator('[data-view=front][data-item-id]')).toHaveCount(2)
  await expect(page.getByRole('heading', { name: 'Box', level: 2 })).toBeVisible()
})

test('presses a button with the space bar, but not one that was clicked', async ({ page }) => {
  await openPlan(page)
  const items = page.locator('[data-view=front][data-item-id]')
  // Clicked with the mouse: space is for panning and must not add a second desk.
  await page.getByRole('button', { name: /^Desk/ }).click()
  const before = (await items.first().boundingBox())!
  await page.mouse.move(700, 800)
  await page.keyboard.down('Space')
  await page.mouse.down()
  await page.mouse.move(740, 800, { steps: 4 })
  await page.mouse.up()
  await page.keyboard.up('Space')
  await expect(items).toHaveCount(2)
  expect((await items.first().boundingBox())!.x - before.x).toBeCloseTo(40, 0)

  // Reached with the keyboard: space presses it.
  await page.getByRole('searchbox').focus()
  await page.keyboard.press('Tab')
  await expect(page.locator('button:focus-visible')).toHaveCount(1)
  await page.keyboard.press('Space')
  await expect(items).toHaveCount(3)
})
