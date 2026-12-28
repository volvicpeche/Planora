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

test('the button is there on a phone in every view, and explains an empty plan', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto('/')
  await page.getByRole('button', { name: 'New plan' }).first().click()
  await page.getByRole('button', { name: 'Create', exact: true }).click()
  // The plan opens on its wall, not in 3D.
  await page.getByRole('button', { name: 'See it in my room' }).click()
  await expect(page.getByText('there is nothing to show yet')).toBeVisible()
  await expect(page.getByRole('application', { name: '3D view' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'See it in my room' })).toBeVisible()
})

test('Chrome on an iPhone sends to Safari', async ({ browser }) => {
  const context = await browser.newContext({
    locale: 'en-US',
    viewport: { width: 390, height: 800 },
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0 Mobile/15E148 Safari/604.1',
  })
  const page = await context.newPage()
  await page.goto('/')
  await page.getByRole('button', { name: 'Open the example' }).click()
  await page.getByRole('button', { name: 'See it in my room' }).click()
  const dialog = page.getByRole('dialog', { name: 'See it in my room' })
  await expect(dialog.getByText('this works in Safari')).toBeVisible()
  await expect(dialog.getByRole('textbox', { name: 'Link' })).toHaveValue(/\/view\/#1/)
  await context.close()
})
