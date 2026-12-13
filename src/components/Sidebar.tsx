import { useState } from 'react'
import { relativeTime } from '../lib/colors'
import { countNodes } from '../lib/outline'
import { useStore } from '../store'

export function Sidebar() {
  const projects = useStore((s) => s.projects)
  const activeProjectId = useStore((s) => s.activeProjectId)
  const collapsed = useStore((s) => s.sidebarCollapsed)
  const selectProject = useStore((s) => s.selectProject)
  const createProject = useStore((s) => s.createProject)
  const renameProject = useStore((s) => s.renameProject)
  const deleteProject = useStore((s) => s.deleteProject)
  const duplicateProject = useStore((s) => s.duplicateProject)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [menuId, setMenuId] = useState<string | null>(null)

  if (collapsed) {
    return (
      <aside className="flex h-full w-[72px] shrink-0 flex-col items-center border-r border-[var(--line)] bg-[var(--bg-soft)] py-5">
        <Mark />
        <div className="mt-8 flex flex-1 flex-col items-center gap-2 overflow-y-auto scrollbar-thin">
          {projects.map((p) => (
            <button
              key={p.id}
              title={p.name}
              onClick={() => selectProject(p.id)}
              className={`grid h-10 w-10 place-items-center rounded-2xl transition ${
                p.id === activeProjectId ? 'ring-2 ring-[var(--accent)]' : 'hover:bg-[var(--elev)]'
              }`}
              style={{ background: `${p.color}22`, color: p.color }}
            >
              <span className="font-serif text-sm">{p.name.slice(0, 1)}</span>
            </button>
          ))}
        </div>
        <button
          onClick={createProject}
          className="mt-3 grid h-10 w-10 place-items-center rounded-2xl border border-dashed border-[var(--line-strong)] text-[var(--muted)] hover:text-[var(--text)]"
          title="새 프로젝트"
        >
          +
        </button>
      </aside>
    )
  }

  return (
    <aside className="flex h-full w-[280px] shrink-0 flex-col border-r border-[var(--line)] bg-[var(--bg-soft)]">
      <div className="flex items-center gap-3 px-5 pt-6 pb-4">
        <Mark />
        <div>
          <div className="font-serif text-[22px] leading-none tracking-tight">Lumen</div>
          <div className="mt-1 text-[11px] tracking-[0.18em] text-[var(--muted)] uppercase">생각의 지도</div>
        </div>
      </div>

      <div className="px-4 pb-3">
        <button
          onClick={createProject}
          className="flex w-full items-center justify-between rounded-2xl border border-[var(--line)] bg-[var(--elev)] px-3.5 py-2.5 text-left text-sm text-[var(--text)] transition hover:border-[var(--line-strong)]"
        >
          <span>새 프로젝트</span>
          <kbd>⌘N</kbd>
        </button>
      </div>

      <div className="px-5 pb-2 text-[11px] tracking-[0.16em] text-[var(--faint)] uppercase">Projects</div>
      <div className="flex-1 overflow-y-auto px-3 pb-6 scrollbar-thin">
        {projects.map((p) => {
          const active = p.id === activeProjectId
          return (
            <div
              key={p.id}
              className={`group relative mb-1 rounded-2xl px-3 py-2.5 transition ${
                active ? 'bg-[var(--elev-strong)]' : 'hover:bg-[var(--elev)]'
              }`}
            >
              <button className="flex w-full items-start gap-3 text-left" onClick={() => selectProject(p.id)}>
                <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: p.color }} />
                <span className="min-w-0 flex-1">
                  {editingId === p.id ? (
                    <input
                      autoFocus
                      defaultValue={p.name}
                      className="w-full rounded-md bg-transparent text-sm outline-none"
                      onClick={(e) => e.stopPropagation()}
                      onBlur={(e) => {
                        renameProject(p.id, e.currentTarget.value)
                        setEditingId(null)
                      }}
                      onKeyDown={(e) => {
                        if (e.nativeEvent.isComposing) return
                        if (e.key === 'Enter') e.currentTarget.blur()
                        if (e.key === 'Escape') setEditingId(null)
                      }}
                    />
                  ) : (
                    <span className="block truncate text-sm">{p.name}</span>
                  )}
                  <span className="mt-0.5 block text-[11px] text-[var(--muted)]">
                    {countNodes(p.nodes)} 노드 · {relativeTime(p.updatedAt)}
                  </span>
                </span>
              </button>
              <button
                className="absolute top-2.5 right-2 grid h-7 w-7 place-items-center rounded-lg text-[var(--faint)] opacity-0 transition group-hover:opacity-100 hover:bg-[var(--elev)] hover:text-[var(--text)]"
                onClick={(e) => {
                  e.stopPropagation()
                  setMenuId(menuId === p.id ? null : p.id)
                }}
              >
                ···
              </button>
              {menuId === p.id && (
                <div className="absolute top-10 right-2 z-20 w-36 overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--bg)] shadow-[var(--shadow)]">
                  <MenuItem
                    label="이름 바꾸기"
                    onClick={() => {
                      setEditingId(p.id)
                      setMenuId(null)
                    }}
                  />
                  <MenuItem
                    label="복제"
                    onClick={() => {
                      duplicateProject(p.id)
                      setMenuId(null)
                    }}
                  />
                  <MenuItem
                    label="삭제"
                    danger
                    onClick={() => {
                      deleteProject(p.id)
                      setMenuId(null)
                    }}
                  />
                </div>
              )}
            </div>
          )
        })}
      </div>
    </aside>
  )
}

function Mark() {
  return (
    <div
      className="grid h-10 w-10 place-items-center rounded-2xl"
      style={{ background: 'color-mix(in srgb, var(--accent) 18%, transparent)', color: 'var(--accent)' }}
    >
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
        <circle cx="9" cy="9" r="2.3" fill="currentColor" />
        <path d="M11.3 9H16M2 9h4.7M9 2v3.4M9 12.6V16" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    </div>
  )
}

function MenuItem({ label, onClick, danger }: { label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      className={`block w-full px-3 py-2 text-left text-[13px] hover:bg-[var(--elev)] ${danger ? 'text-[#e08a6a]' : ''}`}
      onClick={onClick}
    >
      {label}
    </button>
  )
}
