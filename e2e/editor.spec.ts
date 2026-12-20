import { expect, test, type Page } from '@playwright/test'
import { fileURLToPath } from 'node:url'

const legacyFile = fileURLToPath(
  new URL('../src/catalog/templates/living-room.legacy.json', import.meta.url),
)

async function createBlankPlan(page: Page, name: string) {
  await page.goto('/')
  await page.getByRole('button', { name: 'New plan' }).first().click()
  await page.getByLabel('Name').fill(name)
  await page.getByLabel('Wall width (cm)').fill('300')
  await page.getByRole('button', { name: 'Create' }).click()
  await expect(page.getByRole('application')).toBeVisible()
}

test('opens the example with both views and dimensions', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Open the example' }).click()
  await expect(page.getByText('FRONT VIEW')).toBeVisible()
  await expect(page.getByText('TOP VIEW')).toBeVisible()
  await expect(page.getByText('758 cm').first()).toBeVisible()
  await expect(page.locator('[data-view=front][data-item-id]')).toHaveCount(14)
})

test('adds an object from the library, then undoes it', async ({ page }) => {
  await createBlankPlan(page, 'Office')
  await page.getByRole('button', { name: /^Desk/ }).click()
  await expect(page.getByRole('heading', { name: 'Desk', level: 2 })).toBeVisible()
  await expect(page.locator('[data-view=front][data-item-id]')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await page.keyboard.press('Control+z')
  await expect(page.locator('[data-view=front][data-item-id]')).toHaveCount(0)
})

test('drags an object and edits it in the inspector', async ({ page }) => {
  await createBlankPlan(page, 'Bedroom')
  await page.getByRole('button', { name: /^Sideboard/ }).click()
  const x = page.getByLabel('From left')
  await expect(x).toHaveValue('70')

  const item = page.locator('[data-view=front][data-item-id]').first()
  const box = (await item.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2, { steps: 6 })
  await page.mouse.up()
  await expect(x).not.toHaveValue('70')

  await x.fill('12,5')
  await x.press('Enter')
  await expect(x).toHaveValue('12.5')
})

test('imports a file from the original prototype and keeps it after a reload', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('import-input').setInputFiles(legacyFile)
  await expect(page.getByText('imported from the original prototype')).toBeVisible()
  await expect(page.getByLabel('Name')).toHaveValue('living-room.legacy')
  await expect(page.locator('[data-view=front][data-item-id]')).toHaveCount(14)

  await page.reload()
  await expect(page.locator('[data-view=front][data-item-id]')).toHaveCount(14)
  await page.getByRole('link', { name: 'Back to plans' }).click()
  await expect(page.getByRole('heading', { name: 'living-room.legacy' })).toBeVisible()
})

test('exports a PNG image', async ({ page }) => {
  await createBlankPlan(page, 'Export me')
  await page.getByRole('button', { name: 'Export' }).click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('menuitem', { name: /PNG/ }).click(),
  ])
  expect(download.suggestedFilename()).toBe('export-me.png')
})

test('creates a room, furnishes it and opens one of its walls', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'New plan' }).first().click()
  await page.getByLabel('Name').fill('Living room')
  await page.getByText('Empty room').click()
  await page.getByLabel('Depth (cm)').fill('380')
  await page.getByRole('button', { name: 'Create' }).click()

  await expect(page.getByRole('tab', { name: 'Room' })).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('polygon[data-wall-id]')).toHaveCount(4)
  await expect(page.getByText('B · 380 cm')).toBeVisible()

  await page.getByTitle('Add “Sofa (2-3 seats)”').click()
  await page.getByTitle('Add “Dining table”').click()
  await expect(page.locator('[data-floor-id]')).toHaveCount(2)
  await expect(page.getByRole('heading', { name: 'Dining table', level: 2 })).toBeVisible()
  await page.keyboard.press('r')
  await expect(page.getByLabel('Rotation')).toHaveValue('90')

  // An L-shaped room has six walls.
  await page.keyboard.press('Escape')
  await page.getByRole('radio', { name: 'L-shaped' }).click()
  await expect(page.locator('polygon[data-wall-id]')).toHaveCount(6)

  await page.locator('polygon[data-wall-id]').first().dblclick()
  await expect(page.getByRole('tab', { name: 'Wall' })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByText('FRONT VIEW')).toBeVisible()
  await page.getByRole('tab', { name: 'Room' }).click()
  await expect(page.locator('[data-floor-id]')).toHaveCount(2)
})

test('adds a door and a partition from the room plan', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'New plan' }).first().click()
  await page.getByText('Empty room').click()
  await page.getByRole('button', { name: 'Create' }).click()

  // The door goes on the selected wall (B).
  await page.getByRole('button', { name: /^B Wall B/ }).click()
  await page.getByTitle('Add “Door”').click()
  await expect(page.getByRole('heading', { name: 'Door', level: 2 })).toBeVisible()
  await expect(page.locator('[data-wall-item-id]')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: /^B Wall B.*1 object/ })).toBeVisible()

  await page.getByTitle('Add “Partition wall”').click()
  await expect(page.locator('[data-partition-id]')).toHaveCount(1)
  await page.getByLabel('Length').fill('200')
  await page.getByLabel('Length').press('Enter')
  await expect(page.getByText('200 cm').first()).toBeVisible()

  // Dragging an end stretches it.
  const end = page.locator('[data-partition-end="2"]')
  const box = (await end.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + 60, box.y + box.height / 2, { steps: 5 })
  await page.mouse.up()
  await expect(page.getByLabel('Length')).not.toHaveValue('200')

  await page.keyboard.press('Delete')
  await expect(page.locator('[data-partition-id]')).toHaveCount(0)
  await page.keyboard.press('Control+z')
  await expect(page.locator('[data-partition-id]')).toHaveCount(1)
})
