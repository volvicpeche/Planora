import { expect, test, type Page } from '@playwright/test'

async function openExampleIn3D(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Open the example' }).click()
  await page.getByRole('tab', { name: '3D' }).click()
  await page.getByRole('button', { name: 'See it in my room' }).click()
}

test('a computer shows a code to open the plan on the phone', async ({ page }) => {
  await openExampleIn3D(page)
  const dialog = page.getByRole('dialog', { name: 'See it in my room' })
  await expect(dialog.getByRole('textbox', { name: 'Link' })).toHaveValue(/\/view\/#1/)
})

test('an iPhone gets a file for its own viewer', async ({ page }) => {
  // Safari says it knows rel="ar"; here the link then downloads the file instead.
  await page.addInitScript(() => {
    DOMTokenList.prototype.supports = (token) => token === 'ar'
  })
  await openExampleIn3D(page)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Start' }).click()
  expect((await download).suggestedFilename()).toBe('planora.usdz')
})
