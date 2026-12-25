import { expect, test, type Page } from '@playwright/test'

async function createPlan(page: Page, name: string) {
  await page.goto('/')
  await page.getByRole('button', { name: 'New plan' }).first().click()
  await page.getByRole('textbox', { name: 'Name' }).fill(name)
  await page.getByRole('button', { name: 'Create' }).click()
  await expect(page.getByRole('application')).toBeVisible()
}

test('backs up every plan and restores them in another browser', async ({ page, browser }) => {
  await createPlan(page, 'Kitchen')
  await createPlan(page, 'Bedroom')
  await page.goto('/')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Back up' }).click()
  const file = await download
  expect(file.suggestedFilename()).toMatch(/^planora-backup-\d{4}-\d\d-\d\d\.json$/)
  await expect(page.getByText('2 plans saved in the backup file')).toBeVisible()

  const context = await browser.newContext({ locale: 'en-US' })
  const other = await context.newPage()
  await other.goto('/')
  await other.getByTestId('import-input').setInputFiles(await file.path())
  await expect(other.getByText('2 plans added')).toBeVisible()
  await expect(other.getByRole('heading', { name: 'Kitchen' })).toBeVisible()
  await other.getByTestId('import-input').setInputFiles(await file.path())
  await expect(other.getByText('2 items already there')).toBeVisible()
  await expect(other.getByRole('main').getByRole('listitem')).toHaveCount(2)
  await context.close()
})

test('suggests a backup after two weeks, until postponed', async ({ page }) => {
  const start = new Date('2026-01-01T10:00:00Z')
  await page.clock.setFixedTime(start)
  await createPlan(page, 'Kitchen')
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Kitchen' })).toBeVisible()
  const reminder = page.getByRole('region', { name: 'Backup reminder' })
  await expect(reminder).toBeHidden()

  await page.clock.setFixedTime(new Date('2026-01-20T10:00:00Z'))
  await page.reload()
  await expect(reminder).toBeVisible()
  await reminder.getByRole('button', { name: 'Later' }).click()
  await expect(reminder).toBeHidden()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Kitchen' })).toBeVisible()
  await expect(reminder).toBeHidden()
})
