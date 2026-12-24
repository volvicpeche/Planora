import { expect, test, type Page } from '@playwright/test'

async function createPlan(page: Page, name: string, width = '400') {
  await page.goto('/')
  await page.getByRole('button', { name: 'New plan' }).first().click()
  await page.getByLabel('Name').fill(name)
  await page.getByLabel('Wall width (cm)').fill(width)
  await page.getByRole('button', { name: 'Create' }).click()
  await expect(page.getByRole('application')).toBeVisible()
}

const items = (page: Page) => page.locator('[data-view=front][data-item-id]')

test('keeps a large size when its field is only visited, and cancels a rename', async ({
  page,
}) => {
  await createPlan(page, 'Loft', '1234')
  const width = page.getByLabel('Width', { exact: true })
  await width.click()
  await page.keyboard.press('Tab')
  await expect(width).toHaveValue('1234')
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled()

  const name = page.getByLabel('Name')
  await name.fill('Oops')
  await name.press('Escape')
  await expect(name).toHaveValue('Loft')
})

test('does not overwrite a plan changed in another tab', async ({ page, context }) => {
  await createPlan(page, 'Shared')
  const other = await context.newPage()
  await other.goto(page.url())
  await expect(other.getByRole('application')).toBeVisible()

  await page.getByRole('button', { name: /^Desk/ }).click()
  await expect(page.getByText('Saved in this browser')).toBeVisible()
  await page.waitForTimeout(800) // Longer than the autosave delay.

  await other.getByRole('button', { name: /^Sideboard/ }).click()
  await expect(other.getByText('changed in another tab')).toBeVisible()
  await other.getByRole('button', { name: 'Save mine as a copy' }).click()
  await expect(other.getByLabel('Name').first()).toHaveValue('Shared (copy)')
  await expect(items(other)).toHaveCount(1)

  await page.reload()
  await expect(page.getByLabel('Name').first()).toHaveValue('Shared')
  await expect(items(page)).toHaveCount(1)
  await items(page).first().click()
  await expect(page.getByRole('heading', { name: 'Desk', level: 2 })).toBeVisible()
})

test('asks before a new room shape removes objects', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'New plan' }).first().click()
  await page.getByText('Empty room').click()
  await page.getByRole('button', { name: 'Create' }).click()
  await page.getByRole('radio', { name: 'L-shaped' }).click()
  await page
    .getByRole('button', { name: /Wall F/ })
    .first()
    .click()
  await page.getByRole('button', { name: /^Window/ }).click()
  await page.keyboard.press('Escape')

  await page.getByRole('radio', { name: 'Rectangle' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText('1 object on a removed wall')).toBeVisible()
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByRole('radio', { name: 'L-shaped' })).toBeChecked()

  await page.getByRole('radio', { name: 'Rectangle' }).click()
  await dialog.getByRole('button', { name: 'Change the shape' }).click()
  await expect(page.getByRole('radio', { name: 'Rectangle' })).toBeChecked()
})
