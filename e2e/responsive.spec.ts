import { expect, test } from '@playwright/test'

// On phones, a page wider than the screen also moves dialogs out of sight.
test('the editor is never wider than the screen', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'New plan' }).first().click()
  // A room has the widest toolbar: it adds a menu of walls.
  await page.getByRole('radio', { name: /Empty room/ }).check({ force: true })
  await page.getByRole('button', { name: 'Create', exact: true }).click()
  const tabs = page.getByRole('tablist').getByRole('tab')
  await expect(tabs).toHaveCount(3)
  for (const width of [360, 412, 768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    for (const i of [0, 1, 2]) {
      await tabs.nth(i).click()
      if (i === 1) await expect(page.getByRole('combobox', { name: /wall/i }).first()).toBeVisible()
      const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth)
      expect(contentWidth, `tab ${i} at ${width} px`).toBeLessThanOrEqual(width)
    }
    if (width >= 1280) {
      // On one row, the last tool stays clear of the Share button.
      await tabs.nth(1).click()
      const snap = await page.getByRole('button', { name: /^Snap to items/ }).boundingBox()
      const share = await page.getByRole('button', { name: 'Share' }).boundingBox()
      expect(snap!.x + snap!.width).toBeLessThanOrEqual(share!.x)
    }
  }
})
