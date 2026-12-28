import { expect, it } from 'vitest'
import { createProjectFromTemplate } from '../../catalog/templates'
import { packPlan, unpackPlan } from './shareLink'

const example = createProjectFromTemplate({ name: 'Salon d’été — 客厅', template: 'living-room' })

it('packs a plan into a short link text and back', async () => {
  const text = await packPlan(example)
  expect(text).toMatch(/^[\w-]+$/)
  expect(text.length).toBeLessThan(1000)
  const back = (await unpackPlan(text))!
  expect(back.name).toBe(example.name)
  expect(back.walls[0]!.items).toHaveLength(example.walls[0]!.items.length)
})

it('refuses cut, damaged and oversized links', async () => {
  const text = await packPlan(example)
  expect(await unpackPlan('')).toBeNull()
  expect(await unpackPlan(text.slice(0, 200))).toBeNull()
  expect(await unpackPlan('1%%%')).toBeNull()
  expect(await unpackPlan(`9${text.slice(1)}`)).toBeNull()
  // 50 MB of spaces, packed the same way as a plan.
  const spaces = new ReadableStream<Uint8Array<ArrayBuffer>>({
    start(controller) {
      controller.enqueue(new Uint8Array(50 * 1024 * 1024).fill(32))
      controller.close()
    },
  })
  const packed = await new Response(
    spaces.pipeThrough(new CompressionStream('deflate-raw')),
  ).arrayBuffer()
  const bomb = btoa(String.fromCharCode(...new Uint8Array(packed)))
  expect(await unpackPlan(`1${bomb.replaceAll('+', '-').replaceAll('/', '_')}`)).toBeNull()
})
