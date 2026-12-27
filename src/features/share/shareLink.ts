import type { Project } from '../../domain/schema'
import { readSharedPlan, sharedPlanData } from '../../domain/share'

/** First character of the data: how it is packed, in case that changes one day. */
const PACKING = '1'
/** A small link can unpack into a huge text, so reading stops here. */
const MAX_BYTES = 5 * 1024 * 1024

async function readAll(stream: ReadableStream<Uint8Array>, max: number): Promise<Uint8Array> {
  const reader = stream.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > max) {
      await reader.cancel()
      throw new Error('Shared plan too large')
    }
    chunks.push(value)
  }
  const all = new Uint8Array(size)
  let at = 0
  for (const chunk of chunks) {
    all.set(chunk, at)
    at += chunk.length
  }
  return all
}

const streamOf = (bytes: Uint8Array<ArrayBuffer>) =>
  new ReadableStream<Uint8Array<ArrayBuffer>>({
    start(controller) {
      controller.enqueue(bytes)
      controller.close()
    },
  })

/** The whole plan as text that fits in a link. */
export async function packPlan(project: Project): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(sharedPlanData(project)))
  const packed = await readAll(
    streamOf(json).pipeThrough(new CompressionStream('deflate-raw')),
    Number.POSITIVE_INFINITY,
  )
  let binary = ''
  for (const byte of packed) binary += String.fromCharCode(byte)
  return PACKING + btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

/** Plan of a link, or null when the link is cut, damaged or not one of ours. */
export async function unpackPlan(text: string): Promise<Project | null> {
  if (!text.startsWith(PACKING)) return null
  try {
    const binary = atob(text.slice(1).replaceAll('-', '+').replaceAll('_', '/'))
    const packed = Uint8Array.from(binary, (c) => c.charCodeAt(0))
    const json = await readAll(
      streamOf(packed).pipeThrough(new DecompressionStream('deflate-raw')),
      MAX_BYTES,
    )
    return readSharedPlan(JSON.parse(new TextDecoder().decode(json)))
  } catch {
    return null
  }
}

/**
 * Address that opens a copy of the plan. The plan is after the #, a part that browsers never
 * send to the server.
 */
export async function shareUrl(project: Project): Promise<string> {
  const page = new URL(`${import.meta.env.BASE_URL}view/`, window.location.origin)
  return `${page.href}#${await packPlan(project)}`
}
