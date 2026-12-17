import { useMemo, useState } from 'react'
import { zoomToward, ZOOM_STEP } from '../lib/camera'
import { useStore } from '../store'
import { Modal } from './HelpOverlay'

export function CommandPalette() {
  const projects = useStore((s) => s.projects)
  const setOverlay = useStore((s) => s.setOverlay)
  const createProject = useStore((s) => s.createProject)
  const selectProject = useStore((s) => s.selectProject)
  const requestFit = useStore((s) => s.requestFit)
  const toggleSidebar = useStore((s) => s.toggleSidebar)
  const openDetail = useStore((s) => s.openDetail)
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)

  const items = useMemo(() => {
    const commands = [
      { id: 'new', label: '새 프로젝트', hint: '⌘N', run: () => createProject() },
      { id: 'zoom-in', label: '확대', hint: '⌘+', run: () => {
        const s = useStore.getState()
        const next = zoomToward(s.pan, s.zoom, ZOOM_STEP)
        s.setPanZoom(next.pan, next.zoom)
      } },
      { id: 'zoom-out', label: '축소', hint: '⌘−', run: () => {
        const s = useStore.getState()
        const next = zoomToward(s.pan, s.zoom, 1 / ZOOM_STEP)
        s.setPanZoom(next.pan, next.zoom)
      } },
      { id: 'fit', label: '화면에 맞추기', hint: '⌘0', run: () => requestFit() },
      { id: 'help', label: '단축키 보기', hint: '?', run: () => setOverlay('help') },
      { id: 'search', label: '노드 검색', hint: '⌘F', run: () => setOverlay('search') },
      { id: 'settings', label: '설정 · 테마와 글꼴', hint: '⌘,', run: () => setOverlay('settings') },
      { id: 'sidebar', label: '사이드바 접기/펼치기', hint: '⌘\\', run: () => toggleSidebar() },
      { id: 'detail', label: '선택 노드 상세 열기', hint: '⌘Enter', run: () => openDetail() },
      { id: 'vault', label: '저장소', hint: '⌘S', run: () => setOverlay('vault') },
      ...projects.map((p) => ({
        id: `p-${p.id}`,
        label: `열기 · ${p.name}`,
        hint: '',
        run: () => selectProject(p.id),
      })),
    ]
    const q = query.trim().toLowerCase()
    return q ? commands.filter((c) => c.label.toLowerCase().includes(q)) : commands
  }, [projects, query, createProject, requestFit, setOverlay, toggleSidebar, selectProject, openDetail])

  const run = (i: number) => {
    const item = items[i]
    if (!item) return
    if (item.id !== 'help' && item.id !== 'search' && item.id !== 'vault' && item.id !== 'settings') setOverlay('none')
    item.run()
  }

  return (
    <Modal onClose={() => setOverlay('none')}>
      <input
        autoFocus
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setIndex(0)
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            setIndex((i) => Math.min(items.length - 1, i + 1))
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setIndex((i) => Math.max(0, i - 1))
          } else if (e.key === 'Enter') {
            e.preventDefault()
            run(index)
          } else if (e.key === 'Escape') {
            setOverlay('none')
          }
        }}
        placeholder="명령 또는 프로젝트"
        className="mb-4 w-full border-b border-[var(--line)] bg-transparent pb-3 font-serif text-[22px] outline-none placeholder:text-[var(--faint)]"
      />
      <div className="max-h-[360px] overflow-y-auto scrollbar-thin">
        {items.map((item, i) => (
          <button
            key={item.id}
            onClick={() => run(i)}
            className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm ${
              i === index ? 'bg-[var(--elev-strong)]' : 'hover:bg-[var(--elev)]'
            }`}
          >
            <span>{item.label}</span>
            {item.hint && <kbd>{item.hint}</kbd>}
          </button>
        ))}
        {items.length === 0 && <div className="px-3 py-6 text-sm text-[var(--muted)]">결과가 없습니다</div>}
      </div>
    </Modal>
  )
}
