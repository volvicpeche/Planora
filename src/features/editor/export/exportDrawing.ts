import { createElement } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import type { Project, Room, Wall } from '../../../domain/schema'
import { downloadBlob, slugify } from '../../../persistence/fileIO'
import { MARGINS, VIEW_GAP_PX, planDepthFor, type Viewport } from '../canvas/viewport'
import { ROOM_MARGIN_PX, fitRoomViewport, roomViewBounds } from '../room/roomViewport'
import { Drawing, HEADER, RoomDrawing, type DrawingText } from './Drawing'

const WIDTH = 1600
const FOOTER = 36
/** Control characters that XML does not allow, e.g. pasted in a name. */
// oxlint-disable-next-line no-control-regex
const INVALID_XML_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g

/** Standalone SVG of both views, sized for printing or sharing. */
export function renderDrawingSvg(
  project: Project,
  wall: Wall,
  text: DrawingText,
): { svg: string; width: number; height: number } {
  const depth = planDepthFor(wall.items)
  const scale = (WIDTH - MARGINS.left - MARGINS.right) / wall.width
  const viewport: Viewport = { scale, ox: MARGINS.left, oy: MARGINS.top }
  const height = Math.ceil(
    HEADER + MARGINS.top + (wall.height + depth) * scale + VIEW_GAP_PX + MARGINS.bottom + FOOTER,
  )

  const svg = renderToSvg(
    createElement(Drawing, { wall, project, text, width: WIDTH, height, viewport, depth }),
  )
  return { svg, width: WIDTH, height }
}

/** Standalone SVG of the room's floor plan. */
export function renderRoomSvg(
  project: Project,
  room: Room,
  text: DrawingText,
): { svg: string; width: number; height: number } {
  const bounds = roomViewBounds(room)
  const planW = WIDTH
  const scale = (planW - ROOM_MARGIN_PX * 2) / bounds.w
  const planH = Math.ceil(bounds.h * scale + ROOM_MARGIN_PX * 2)
  const viewport = fitRoomViewport({ width: planW, height: planH }, bounds)
  const height = HEADER + planH + FOOTER
  const svg = renderToSvg(
    createElement(RoomDrawing, { project, room, text, width: WIDTH, height, viewport }),
  )
  return { svg, width: WIDTH, height }
}

function renderToSvg(element: ReturnType<typeof createElement>): string {
  const host = document.createElement('div')
  const root = createRoot(host)
  flushSync(() => {
    root.render(element)
  })
  // Item tooltips and handles are useful on screen only.
  host.querySelectorAll('title').forEach((el) => el.remove())
  host.querySelectorAll('[data-handle]').forEach((el) => el.remove())
  // Written as XML: innerHTML would write HTML entities such as &nbsp;, invalid in an SVG file.
  const xml = new XMLSerializer().serializeToString(host.querySelector('svg')!)
  const svg = `<?xml version="1.0" encoding="UTF-8"?>\n${xml.replace(INVALID_XML_CHARS, '')}`
  root.unmount()
  return svg
}

export function downloadSvg(project: Project, svg: string): void {
  downloadBlob(`${slugify(project.name)}.svg`, new Blob([svg], { type: 'image/svg+xml' }))
}

export async function downloadPng(
  project: Project,
  drawing: { svg: string; width: number; height: number },
  pixelRatio = 2,
): Promise<void> {
  const url = URL.createObjectURL(new Blob([drawing.svg], { type: 'image/svg+xml' }))
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = drawing.width * pixelRatio
    canvas.height = drawing.height * pixelRatio
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas not available')
    ctx.scale(pixelRatio, pixelRatio)
    ctx.drawImage(img, 0, 0)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (!blob) throw new Error('PNG encoding failed')
    downloadBlob(`${slugify(project.name)}.png`, blob)
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Prints the drawing through a hidden frame, so no popup is needed. */
export function printDrawing(title: string, svg: string): void {
  const frame = document.createElement('iframe')
  frame.style.position = 'fixed'
  frame.style.width = '0'
  frame.style.height = '0'
  frame.style.border = '0'
  document.body.appendChild(frame)
  const doc = frame.contentDocument
  if (!doc) return
  doc.open()
  doc.write(
    `<!doctype html><html><head><title>${escapeHtml(title)}</title><style>@page{size:landscape;margin:10mm}html,body{margin:0}svg{width:100%;height:auto}</style></head><body>${svg.replace(/^<\?xml[^>]*>\s*/, '')}</body></html>`,
  )
  doc.close()
  frame.contentWindow?.focus()
  frame.contentWindow?.print()
  setTimeout(() => frame.remove(), 1000)
}

function escapeHtml(text: string): string {
  return text.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  )
}
