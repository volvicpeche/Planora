import { expect, test } from '@playwright/test'

test('opens a shared plan in another browser and saves a copy', async ({ page, browser }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Open the example' }).click()
  await page.getByRole('button', { name: 'Share' }).click()
  await expect(page.getByRole('img', { name: 'QR code of the link' })).toBeVisible()
  const link = await page.getByRole('textbox', { name: 'Link' }).inputValue()
  expect(link).toContain('/view/#')

  const context = await browser.newContext({ locale: 'en-US' })
  const other = await context.newPage()
  const requests: string[] = []
  other.on('request', (r) => requests.push(r.url()))
  await other.goto(link)
  await expect(other.getByRole('heading', { name: 'Living room example' })).toBeVisible()
  await expect(other.locator('[aria-label="3D view"] canvas')).toBeVisible()
  // The plan itself never leaves the browser.
  const data = link.split('#')[1]!
  expect(requests.some((url) => new URL(url).pathname.includes(data.slice(0, 40)))).toBe(false)

  // Looking at a plan stores nothing; saving does.
  await other.getByRole('button', { name: 'Save a copy' }).click()
  await expect(other).toHaveURL(/\/p\/prj_/)
  await expect(other.locator('[data-view=front][data-item-id]')).toHaveCount(14)
  await other.goto('/')
  await expect(other.getByRole('main').getByRole('listitem')).toHaveCount(1)

  await other.goto('/view/#1broken')
  await expect(other.getByText('This link is incomplete or damaged')).toBeVisible()
  await context.close()
})
