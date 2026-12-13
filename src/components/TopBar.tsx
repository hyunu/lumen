import type { ReactNode } from 'react'
import { zoomToward, ZOOM_STEP } from '../lib/camera'
import { countNodes } from '../lib/outline'
import { useStore } from '../store'
import { VaultChip } from './VaultChip'

export function TopBar() {
  const project = useStore((s) => s.active())
  const zoom = useStore((s) => s.zoom)
  const renameProject = useStore((s) => s.renameProject)
  const requestFit = useStore((s) => s.requestFit)
  const toggleSidebar = useStore((s) => s.toggleSidebar)
  const setOverlay = useStore((s) => s.setOverlay)
  const setPanZoom = useStore((s) => s.setPanZoom)
  const pan = useStore((s) => s.pan)

  if (!project) return null

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between px-4 py-4">
      <div className="pointer-events-auto flex items-center gap-2">
        <IconButton label="사이드바" onClick={toggleSidebar}>
          <Bars />
        </IconButton>
        <div className="flex items-center gap-3 rounded-2xl border border-[var(--line)] bg-[color-mix(in_srgb,var(--bg)_78%,transparent)] px-3 py-1.5 backdrop-blur-xl">
          <span className="h-2 w-2 rounded-full" style={{ background: project.color }} />
          <input
            value={project.name}
            onChange={(e) => renameProject(project.id, e.target.value)}
            className="w-[min(42vw,280px)] bg-transparent font-serif text-[17px] tracking-tight outline-none"
          />
          <span className="text-[11px] text-[var(--muted)]">{countNodes(project.nodes)} 노드</span>
        </div>
        <VaultChip />
      </div>

      <div className="pointer-events-auto flex items-center gap-1.5 rounded-2xl border border-[var(--line)] bg-[color-mix(in_srgb,var(--bg)_78%,transparent)] p-1 backdrop-blur-xl">
        <IconButton
          label="축소 ⌘−"
          onClick={() => {
            const next = zoomToward(pan, zoom, 1 / ZOOM_STEP)
            setPanZoom(next.pan, next.zoom)
          }}
        >
          −
        </IconButton>
        <button title="화면에 맞추기 ⌘0" onClick={requestFit} className="min-w-[52px] rounded-xl px-2 py-1.5 text-[12px] text-[var(--muted)] hover:bg-[var(--elev)]">
          {Math.round(zoom * 100)}%
        </button>
        <IconButton
          label="확대 ⌘+"
          onClick={() => {
            const next = zoomToward(pan, zoom, ZOOM_STEP)
            setPanZoom(next.pan, next.zoom)
          }}
        >
          +
        </IconButton>
        <span className="mx-1 h-4 w-px bg-[var(--line)]" />
        <IconButton label="검색" onClick={() => setOverlay('search')}>
          ⌕
        </IconButton>
        <IconButton label="명령" onClick={() => setOverlay('command')}>
          ⌘
        </IconButton>
        <IconButton label="설정" onClick={() => setOverlay('settings')}>
          <Gear />
        </IconButton>
        <IconButton label="단축키" onClick={() => setOverlay('help')}>
          ?
        </IconButton>
      </div>
    </div>
  )
}

function IconButton({ children, onClick, label }: { children: ReactNode; onClick: () => void; label: string }) {
  return (
    <button
      title={label}
      onClick={onClick}
      className="grid h-8 w-8 place-items-center rounded-xl text-[13px] text-[var(--muted)] transition hover:bg-[var(--elev)] hover:text-[var(--text)]"
    >
      {children}
    </button>
  )
}

function Bars() {
  return (
    <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
      <path d="M2.5 4h10M2.5 7.5h10M2.5 11h10" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  )
}

function Gear() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <path
        d="M5.6 1.3h2.8l.35 1.4a4.7 4.7 0 0 1 1.15.66l1.38-.5.1.4 1.4 2.42-1.03 1.04c.06.3.1.6.1.9 0 .3-.04.6-.1.9l1.03 1.04-1.4 2.42-.1.4-1.38-.5a4.7 4.7 0 0 1-1.15.66l-.35 1.4H5.6l-.35-1.4a4.7 4.7 0 0 1-1.15-.66l-1.38.5-.1-.4L1.22 8.82l1.03-1.04A4.4 4.4 0 0 1 2.15 7c0-.3.04-.6.1-.9L1.22 5.06 2.62 2.64l.1-.4 1.38.5c.35-.28.74-.5 1.15-.66L5.6 1.3Z"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <circle cx="7" cy="7" r="1.7" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  )
}
