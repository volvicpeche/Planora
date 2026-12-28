import { expect, test } from '@playwright/test'

test('dresses walls, floor and furniture, and keeps it all after a reload', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'New plan' }).first().click()
  await page.getByText('Empty room').click()
  await page.getByRole('button', { name: 'Create' }).click()

  await page.getByRole('button', { name: 'Red brick' }).click()
  await page.getByRole('button', { name: 'Use on every wall' }).click()
  await page.getByRole('button', { name: 'Oak herringbone' }).click()
  // The other walls got the brick too.
  await page
    .getByRole('button', { name: /Wall C/ })
    .first()
    .click()
  await expect(page.getByRole('heading', { name: 'Finish of wall C' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Red brick' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )

  await page.getByTitle('Add “Dining table”').click()
  await page.getByRole('button', { name: 'Walnut', exact: true }).click()
  await expect(page.getByLabel('Colour')).toHaveValue('#855a3c')

  await page.getByRole('tab', { name: '3D' }).click()
  await expect(page.locator('[aria-label="3D view"] canvas')).toBeVisible()
  await expect(page.getByText('Saved in this browser')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Oak herringbone' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  // A finish can be taken off.
  await page.getByRole('button', { name: 'Reset' }).last().click()
  await expect(page.getByRole('button', { name: 'Oak herringbone' })).toHaveAttribute(
    'aria-pressed',
    'false',
  )
})

test('gives the doors of a cabinet another finish than its body', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'New plan' }).first().click()
  await page.getByRole('button', { name: 'Create' }).click()
  await page.getByTitle('Add “Sideboard”').click()
  await page.getByRole('button', { name: 'Navy blue' }).click()

  await page.getByRole('radio', { name: 'Doors and drawers' }).click()
  await page.getByRole('button', { name: 'Oak', exact: true }).click()
  await expect(page.getByLabel('Colour')).toHaveValue('#c9935d')
  await page.getByRole('radio', { name: 'Body' }).click()
  await expect(page.getByLabel('Colour')).toHaveValue('#2f3e56')

  await page.getByRole('radio', { name: 'Doors and drawers' }).click()
  await page.getByRole('button', { name: 'Same as the body' }).click()
  await expect(page.getByLabel('Colour')).toHaveValue('#2f3e56')
})
