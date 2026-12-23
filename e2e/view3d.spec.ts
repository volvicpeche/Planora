import { expect, test, type Page } from '@playwright/test'

/** Number of distinct colours on a grid of points of the 3D canvas (1 = blank). */
async function canvasColours(page: Page): Promise<number> {
  return page.locator('[aria-label="3D view"] canvas').evaluate((el) => {
    const source = el as HTMLCanvasElement
    const copy = document.createElement('canvas')
    copy.width = 64
    copy.height = 64
    const ctx = copy.getContext('2d')!
    ctx.drawImage(source, 0, 0, 64, 64)
    const data = ctx.getImageData(0, 0, 64, 64).data
    const colours = new Set<string>()
    for (let i = 0; i < data.length; i += 4) colours.add(`${data[i]},${data[i + 1]},${data[i + 2]}`)
    return colours.size
  })
}

async function open3d(page: Page) {
  await page.getByRole('tab', { name: '3D' }).click()
  await expect(page.getByRole('application', { name: '3D view' })).toBeVisible()
  await expect(page.locator('[aria-label="3D view"] canvas')).toBeVisible()
  await expect.poll(() => canvasColours(page), { timeout: 15_000 }).toBeGreaterThan(20)
}

test('shows the example wall in 3D', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Open the example' }).click()
  await open3d(page)
  await expect(page.getByRole('button', { name: 'Front' })).toBeVisible()
  // Back to the wall view: the 2D drawing is still there.
  await page.getByRole('tab', { name: 'Wall' }).click()
  await expect(page.getByText('FRONT VIEW')).toBeVisible()
})

test('shows a furnished room in 3D and adds furniture from there', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'New plan' }).first().click()
  await page.getByText('Empty room').click()
  await page.getByRole('button', { name: 'Create' }).click()
  await page.getByTitle('Add “Sofa (2-3 seats)”').click()
  await page.keyboard.press('Escape')

  await open3d(page)
  const view = page.getByRole('application', { name: '3D view' })
  const solids = Number(await view.getAttribute('data-solids'))

  // The library adds to the room, and the scene follows.
  await page.getByTitle('Add “Dining table”').click()
  await expect(page.getByRole('heading', { name: 'Dining table', level: 2 })).toBeVisible()
  await expect(view).toHaveAttribute('data-solids', String(solids + 1))

  await page.getByRole('button', { name: 'C', exact: true }).click()
  await page.getByRole('button', { name: 'See through' }).click()
  await expect(page.getByRole('button', { name: 'See through' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect.poll(() => canvasColours(page)).toBeGreaterThan(20)

  await page.keyboard.press('Control+z')
  await expect(view).toHaveAttribute('data-solids', String(solids))
})
