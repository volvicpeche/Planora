import { createItem } from './model'
import type { Item } from './schema'

/** Item with sensible defaults for tests. */
export function makeItem(overrides: Partial<Item> = {}): Item {
  return {
    ...createItem({
      name: 'Item',
      kind: 'furniture',
      shape: 'box',
      x: 0,
      y: 0,
      w: 10,
      h: 10,
      d: 10,
      color: '#cccccc',
      collides: true,
    }),
    ...overrides,
  }
}
