import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import { measureFonts } from '../lib/appearance'
import { bindViewport, MAX_ZOOM, MIN_ZOOM, pinchFactor, zoomAt } from '../lib/camera'
import { layoutMap } from '../lib/layout'
import { clearMeasureCache } from '../lib/measure'
import { subtreeIds } from '../lib/outline'
import { useStore } from '../store'
import { MapNodeView } from './MapNodeView'

export function Canvas() {
  const project = useStore((s) => s.active())
  const selectedId = useStore((s) => s.selectedId)
  const editingId = useStore((s) => s.editingId)
  const pan = useStore((s) => s.pan)
  const zoom = useStore((s) => s.zoom)
  const fitNonce = useStore((s) => s.fitNonce)
  const fontId = useStore((s) => s.fontId)
  const setPanZoom = useStore((s) => s.setPanZoom)
  const viewportRef = useRef<HTMLDivElement>(null)
  const [fontsReady, setFontsReady] = useState(false)
  const dragging = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null)
  const spaceDown = useRef(false)
  const skipEnsure = useRef(true)

  const setViewport = (el: HTMLDivElement | null) => {
    viewportRef.current = el
    bindViewport(el)
  }

  useEffect(() => {
    setFontsReady(false)
    clearMeasureCache()
    void document.fonts.ready.then(() => {
      // 웹폰트가 로드된 뒤 다시 측정해야 글자 폭이 정확해진다.
      clearMeasureCache()
      setFontsReady(true)
    })
  }, [fontId])

  const layout = useMemo(() => {
    if (!project) return null
    void fontsReady
    return layoutMap(project.nodes, project.rootId, project.color, measureFonts(fontId))
  }, [project, fontsReady, fontId])

  const pathIds = useMemo(() => {
    if (!project || !selectedId) return new Set<string>()
    const ids = new Set<string>([selectedId, ...subtreeIds(project.nodes, selectedId)])
    let cur = project.nodes[selectedId]
    while (cur?.parentId) {
      ids.add(cur.parentId)
      cur = project.nodes[cur.parentId]
    }
    return ids
  }, [project, selectedId])

  useEffect(() => {
    const el = viewportRef.current
    if (!el || !project) return
    const current = layoutMap(project.nodes, project.rootId, project.color, measureFonts(fontId))
    const rect = el.getBoundingClientRect()
    const { minX, minY, maxX, maxY } = current.bounds
    const w = Math.max(maxX - minX, 200)
    const h = Math.max(maxY - minY, 120)
    const nextZoom = Math.min((rect.width - 120) / w, (rect.height - 140) / h, 1.05)
    const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, nextZoom))
    const cx = (minX + maxX) / 2
    const cy = (minY + maxY) / 2
    setPanZoom({ x: rect.width / 2 - cx * clamped, y: rect.height / 2 - cy * clamped + 8 }, clamped)
  }, [fitNonce, project?.id])

  useEffect(() => {
    skipEnsure.current = true
  }, [fitNonce, project?.id])

  useEffect(() => {
    if (skipEnsure.current) {
      skipEnsure.current = false
      return
    }
    if (!layout || !selectedId || editingId) return
    const box = layout.boxes[selectedId]
    const el = viewportRef.current
    if (!box || !el) return
    const { pan: p, zoom: z, setPanZoom: set } = useStore.getState()
    const rect = el.getBoundingClientRect()
    const sx = box.x * z + p.x
    const sy = box.y * z + p.y
    const pad = 72
    let nx = p.x
    let ny = p.y
    if (sx < pad) nx += pad - sx
    if (sy < pad + 40) ny += pad + 40 - sy
    if (sx + box.width * z > rect.width - pad) nx -= sx + box.width * z - (rect.width - pad)
    if (sy + box.height * z > rect.height - pad) ny -= sy + box.height * z - (rect.height - pad)
    if (nx !== p.x || ny !== p.y) set({ x: nx, y: ny })
  }, [selectedId])

  useEffect(() => {
    const el = viewportRef.current
    if (!el) return
    const gesture = { zoom: 1, pan: { x: 0, y: 0 }, active: false }

    const pointIn = (clientX: number, clientY: number) => {
      const rect = el.getBoundingClientRect()
      return { x: clientX - rect.left, y: clientY - rect.top }
    }

    const onWheel = (e: WheelEvent) => {
      const { pan: p, zoom: z, setPanZoom: set } = useStore.getState()
      if (gesture.active) {
        e.preventDefault()
        return
      }
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault()
        const origin = pointIn(e.clientX, e.clientY)
        const next = zoomAt(p, z, z * pinchFactor(e.deltaY, e.deltaMode), origin)
        set(next.pan, next.zoom)
        return
      }
      e.preventDefault()
      set({ x: p.x - e.deltaX, y: p.y - e.deltaY })
    }

    const onGestureStart = (e: Event) => {
      e.preventDefault()
      const { pan, zoom } = useStore.getState()
      gesture.active = true
      gesture.zoom = zoom
      gesture.pan = pan
    }

    const onGestureChange = (e: Event) => {
      e.preventDefault()
      const ge = e as Event & { scale: number; clientX: number; clientY: number }
      const { setPanZoom: set } = useStore.getState()
      const next = zoomAt(gesture.pan, gesture.zoom, gesture.zoom * ge.scale, pointIn(ge.clientX, ge.clientY))
      set(next.pan, next.zoom)
    }

    const onGestureEnd = (e: Event) => {
      e.preventDefault()
      gesture.active = false
    }

    el.addEventListener('wheel', onWheel, { passive: false })
    el.addEventListener('gesturestart', onGestureStart)
    el.addEventListener('gesturechange', onGestureChange)
    el.addEventListener('gestureend', onGestureEnd)
    return () => {
      el.removeEventListener('wheel', onWheel)
      el.removeEventListener('gesturestart', onGestureStart)
      el.removeEventListener('gesturechange', onGestureChange)
      el.removeEventListener('gestureend', onGestureEnd)
    }
  }, [project?.id])

  if (!project || !layout) return null

  return (
    <div
      ref={setViewport}
      className="relative h-full w-full overflow-hidden [touch-action:none] [overscroll-behavior:none]"
      style={{
        background: `
          radial-gradient(ellipse 80% 60% at 50% 42%, color-mix(in srgb, ${project.color} 16%, transparent), transparent 58%),
          var(--bg)
        `,
      }}
      onPointerDown={(e) => {
        if (e.button !== 0 && e.button !== 1) return
        if (e.target !== e.currentTarget && e.button !== 1) return
        dragging.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y }
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        if (!dragging.current) return
        const dx = e.clientX - dragging.current.x
        const dy = e.clientY - dragging.current.y
        if (Math.abs(dx) + Math.abs(dy) < 2 && !spaceDown.current && e.buttons !== 4) return
        setPanZoom({ x: dragging.current.panX + dx, y: dragging.current.panY + dy })
      }}
      onPointerUp={() => {
        dragging.current = null
      }}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          backgroundImage: `radial-gradient(circle, var(--grid) 1px, transparent 1px)`,
          backgroundSize: `${22 * zoom}px ${22 * zoom}px`,
          backgroundPosition: `${pan.x}px ${pan.y}px`,
        }}
      />
      <div
        className="pointer-events-none absolute top-0 left-0 origin-top-left will-change-transform"
        style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
      >
        <svg
          className="overflow-visible"
          style={{
            position: 'absolute',
            left: layout.bounds.minX - 80,
            top: layout.bounds.minY - 80,
            width: layout.bounds.maxX - layout.bounds.minX + 160,
            height: layout.bounds.maxY - layout.bounds.minY + 160,
            pointerEvents: 'none',
          }}
          viewBox={`${layout.bounds.minX - 80} ${layout.bounds.minY - 80} ${layout.bounds.maxX - layout.bounds.minX + 160} ${layout.bounds.maxY - layout.bounds.minY + 160}`}
        >
          {layout.edges.map((edge) => {
            const active = !selectedId || pathIds.has(edge.to) || pathIds.has(edge.from)
            return (
              <path
                key={`${edge.from}-${edge.to}`}
                d={edge.d}
                fill="none"
                stroke={edge.color}
                strokeWidth={active ? 1.8 : 1.15}
                strokeOpacity={active ? 0.85 : 0.22}
                strokeLinecap="round"
              />
            )
          })}
        </svg>
        {Object.values(layout.boxes).map((box) => {
          const node = project.nodes[box.id]
          if (!node) return null
          return (
            <MapNodeView
              key={node.id}
              node={node}
              box={box}
              isRoot={node.id === project.rootId}
              selected={selectedId === node.id}
              editing={editingId === node.id}
              dimmed={Boolean(selectedId) && !pathIds.has(node.id)}
              childCount={node.children.length}
            />
          )
        })}
      </div>
      <SpaceTracker value={spaceDown} />
    </div>
  )
}

function SpaceTracker({ value }: { value: MutableRefObject<boolean> }) {
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Space') value.current = true
    }
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space') value.current = false
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [value])
  return null
}
