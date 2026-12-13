export const MIN_ZOOM = 0.28
export const MAX_ZOOM = 2.4
export const ZOOM_STEP = 1.12

let viewport: HTMLElement | null = null

export function bindViewport(el: HTMLElement | null): void {
  viewport = el
}

export function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom))
}

export function viewportCenter(): { x: number; y: number } | null {
  if (!viewport) return null
  const rect = viewport.getBoundingClientRect()
  return { x: rect.width / 2, y: rect.height / 2 }
}

export function zoomAt(
  pan: { x: number; y: number },
  zoom: number,
  nextZoom: number,
  origin: { x: number; y: number },
): { pan: { x: number; y: number }; zoom: number } {
  const next = clampZoom(nextZoom)
  const wx = (origin.x - pan.x) / zoom
  const wy = (origin.y - pan.y) / zoom
  return { pan: { x: origin.x - wx * next, y: origin.y - wy * next }, zoom: next }
}

export function zoomToward(
  pan: { x: number; y: number },
  zoom: number,
  factor: number,
  origin: { x: number; y: number } | null = viewportCenter(),
): { pan: { x: number; y: number }; zoom: number } {
  if (!origin) return { pan, zoom: clampZoom(zoom * factor) }
  return zoomAt(pan, zoom, zoom * factor, origin)
}

export function pinchFactor(deltaY: number, deltaMode: number): number {
  const pixels = deltaMode === 1 ? deltaY * 16 : deltaMode === 2 ? deltaY * 400 : deltaY
  return Math.exp(-pixels / 180)
}
