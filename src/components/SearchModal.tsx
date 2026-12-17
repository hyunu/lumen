import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { hasNodeDetail } from '../types'
import { Modal } from './HelpOverlay'

export function SearchModal() {
  const project = useStore((s) => s.active())
  const setOverlay = useStore((s) => s.setOverlay)
  const select = useStore((s) => s.select)
  const openDetail = useStore((s) => s.openDetail)
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)

  const hits = useMemo(() => {
    if (!project) return []
    const q = query.trim().toLowerCase()
    if (!q) return Object.values(project.nodes).slice(0, 12)
    return Object.values(project.nodes).filter(
      (n) => n.text.toLowerCase().includes(q) || (n.detail ?? '').toLowerCase().includes(q),
    )
  }, [project, query])

  const jump = (id: string) => {
    select(id)
    setOverlay('none')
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
            setIndex((i) => Math.min(hits.length - 1, i + 1))
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setIndex((i) => Math.max(0, i - 1))
          } else if (e.key === 'Enter' && hits[index]) {
            e.preventDefault()
            if (e.shiftKey) {
              select(hits[index].id)
              setOverlay('none')
              openDetail(hits[index].id)
            } else jump(hits[index].id)
          } else if (e.key === 'Escape') {
            setOverlay('none')
          }
        }}
        placeholder="이 프로젝트에서 검색 (Enter 이동 · Shift+Enter 상세)"
        className="mb-4 w-full border-b border-[var(--line)] bg-transparent pb-3 font-serif text-[22px] outline-none placeholder:text-[var(--faint)]"
      />
      <div className="max-h-[360px] overflow-y-auto scrollbar-thin">
        {hits.map((node, i) => (
          <button
            key={node.id}
            onClick={() => jump(node.id)}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm ${
              i === index ? 'bg-[var(--elev-strong)]' : 'hover:bg-[var(--elev)]'
            }`}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: project?.color }} />
            <span className="truncate">{node.text || '아이디어'}</span>
            {hasNodeDetail(node) && <span className="ml-auto shrink-0 text-[11px] text-[var(--faint)]">상세 있음</span>}
          </button>
        ))}
        {hits.length === 0 && <div className="px-3 py-6 text-sm text-[var(--muted)]">맞는 노드가 없습니다</div>}
      </div>
    </Modal>
  )
}
