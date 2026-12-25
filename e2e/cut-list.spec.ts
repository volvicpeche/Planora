import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'

test('lists the boards to cut and the objects to buy', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'New plan' }).first().click()
  await page.getByRole('textbox', { name: 'Name' }).fill('Office')
  await page.getByRole('button', { name: 'Create' }).click()
  await page.getByRole('button', { name: /^Bookcase/ }).click()
  await page.getByRole('button', { name: /^Radiator/ }).click()
  await page.getByRole('button', { name: /^Wall speaker/ }).click()

  await page.getByRole('button', { name: 'Export' }).click()
  await page.getByRole('menuitem', { name: /Cut and shopping lists/ }).click()
  const boards = page.getByRole('table', { name: 'Boards to cut' })
  await expect(boards.getByRole('row', { name: /^2 1940 345 18/ })).toBeVisible()
  await expect(boards.getByRole('row', { name: /^6 864 345 18/ })).toBeVisible()
  await expect(page.getByRole('checkbox', { name: /Wall speaker/ })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: /Radiator/ })).not.toBeChecked()

  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Cut list (CSV)' }).click()
  const file = await download
  expect(file.suggestedFilename()).toBe('office-cut-list.csv')
  expect(await readFile(await file.path(), 'utf8')).toContain('\r\n2,1940,345,18,')

  // Thicker boards make the parts between the sides shorter, and are remembered.
  await page.getByRole('combobox', { name: 'Boards' }).selectOption('25')
  await expect(boards.getByRole('row', { name: /^6 850 345 25/ })).toBeVisible()

  // Bought ready-made: the bookcase moves to the shopping list.
  const shopping = page.getByRole('list', { name: 'Shopping list' })
  await expect(shopping.getByText('Bookcase')).toBeHidden()
  await page.getByRole('checkbox', { name: /Bookcase/ }).click()
  await expect(boards).toBeHidden()
  await expect(shopping.getByText('Bookcase')).toBeVisible()

  // Editor shortcuts leave the plan alone while the dialog is open.
  await page.keyboard.press('Delete')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page.locator('[data-view=front][data-item-id]')).toHaveCount(3)
})
