import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store'
import type { LayoutBox, MapNode, Side } from '../types'
import { hasNodeDetail } from '../types'

type Props = {
  node: MapNode
  box: LayoutBox
  isRoot: boolean
  selected: boolean
  editing: boolean
  dimmed: boolean
  childCount: number
}

export function MapNodeView({ node, box, isRoot, selected, editing, dimmed, childCount }: Props) {
  const startEdit = useStore((s) => s.startEdit)
  const select = useStore((s) => s.select)
  const commitEdit = useStore((s) => s.commitEdit)
  const cancelEdit = useStore((s) => s.cancelEdit)
  const addChild = useStore((s) => s.addChild)
  const addSibling = useStore((s) => s.addSibling)
  const toggleCollapse = useStore((s) => s.toggleCollapse)
  const openDetail = useStore((s) => s.openDetail)
  const inputRef = useRef<HTMLInputElement>(null)
  const [hovered, setHovered] = useState(false)
  const hideTimer = useRef<number | null>(null)

  const showActions = () => {
    if (hideTimer.current !== null) {
      window.clearTimeout(hideTimer.current)
      hideTimer.current = null
    }
    setHovered(true)
  }

  // 노드와 버튼 사이의 빈 틈을 지날 때 잠깐 유지해서 버튼으로 이동할 수 있게 한다.
  const hideActionsSoon = () => {
    if (hideTimer.current !== null) window.clearTimeout(hideTimer.current)
    hideTimer.current = window.setTimeout(() => {
      hideTimer.current = null
      setHovered(false)
    }, 160)
  }

  useEffect(() => {
    return () => {
      if (hideTimer.current !== null) window.clearTimeout(hideTimer.current)
    }
  }, [])

  useEffect(() => {
    if (!editing) return
    const el = inputRef.current
    if (!el) return
    el.focus()
    el.select()
  }, [editing])

  const outward: Side = node.side === 'left' ? 'left' : 'right'
  const plusSides: Side[] = isRoot ? ['left', 'right'] : [outward]
  const actionVis = `transition-opacity duration-150 ${hovered ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'}`

  return (
    <div
      data-node={node.id}
      className="absolute pointer-events-auto"
      onPointerEnter={showActions}
      onPointerLeave={hideActionsSoon}
      style={{
        transform: `translate(${box.x}px, ${box.y}px)`,
        width: box.width,
        height: box.height,
        opacity: dimmed ? 0.38 : 1,
        transition: 'transform 0.38s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease',
        zIndex: selected || editing ? 5 : 2,
      }}
    >
      {/* 편집 중에는 input이 button 안에 들어가지 않도록 별도 컨테이너로 렌더링한다.
          (button 내부 input에서 Space를 누르면 button 클릭으로 처리되어 편집이 취소됨) */}
      {editing ? (
        <div
          className={`relative flex h-full w-full items-center ${isRoot ? 'justify-center rounded-[22px]' : 'rounded-[14px]'} border border-transparent px-[18px] text-left backdrop-blur-md`}
          style={{
            background: isRoot
              ? `linear-gradient(180deg, color-mix(in srgb, ${box.color} 28%, var(--elev-strong)), color-mix(in srgb, ${box.color} 12%, var(--elev)))`
              : 'var(--elev-strong)',
            boxShadow: `0 0 0 1px var(--bg), 0 0 0 3px ${box.color}, 0 18px 50px color-mix(in srgb, ${box.color} 28%, transparent)`,
          }}
        >
          <input
            ref={inputRef}
            defaultValue={node.text}
            className={`h-full w-full bg-transparent outline-none ${isRoot ? 'text-center font-serif text-[22px]' : 'text-[14.5px]'}`}
            onPointerDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              e.stopPropagation()
              if (e.nativeEvent.isComposing || e.key === 'Process') return
              if (e.key === 'Enter') {
                e.preventDefault()
                commitEdit(e.currentTarget.value, node.id)
                if (e.shiftKey) addSibling(true)
                else addSibling(false)
              } else if (e.key === 'Tab') {
                e.preventDefault()
                commitEdit(e.currentTarget.value, node.id)
                addChild(e.shiftKey ? 'left' : 'right')
              } else if (e.key === 'Escape') {
                e.preventDefault()
                cancelEdit()
              }
            }}
            onBlur={(e) => commitEdit(e.currentTarget.value, node.id)}
          />
        </div>
      ) : (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation()
            select(node.id)
          }}
          onDoubleClick={(e) => {
            e.stopPropagation()
            startEdit(node.id)
          }}
          className={`group relative flex h-full w-full items-center ${isRoot ? 'justify-center rounded-[22px]' : 'rounded-[14px]'} border px-[18px] text-left backdrop-blur-md ${
            selected
              ? 'border-transparent'
              : 'border-[var(--line)] hover:border-[var(--line-strong)]'
          }`}
          style={{
            background: isRoot
              ? `linear-gradient(180deg, color-mix(in srgb, ${box.color} 28%, var(--elev-strong)), color-mix(in srgb, ${box.color} 12%, var(--elev)))`
              : 'var(--elev-strong)',
            boxShadow: selected
              ? `0 0 0 1px var(--bg), 0 0 0 3px ${box.color}, 0 18px 50px color-mix(in srgb, ${box.color} 28%, transparent)`
              : isRoot
                ? `0 16px 40px color-mix(in srgb, ${box.color} 18%, transparent)`
                : '0 10px 28px rgba(0,0,0,0.18)',
          }}
        >
          <span
            title={node.text}
            className={`w-full truncate ${isRoot ? 'text-center font-serif text-[22px] tracking-tight' : 'text-[14.5px] font-medium'} ${
              node.text ? '' : 'text-[var(--faint)]'
            }`}
          >
            {node.text || '아이디어'}
          </span>
        </button>
      )}

      {node.collapsed && childCount > 0 && (
        <span
          className="pointer-events-none absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full px-1.5 text-[10px] leading-5"
          style={{ background: box.color, color: '#1c1916' }}
        >
          {childCount}
        </span>
      )}

      {selected && !editing && plusSides.map((side) => (
        <button
          key={side}
          title={side === 'left' ? '왼쪽 가지' : '자식 추가'}
          onPointerDown={(e) => e.stopPropagation()}
          onPointerEnter={showActions}
          onClick={(e) => {
            e.stopPropagation()
            addChild(isRoot ? side : undefined)
          }}
          className={`absolute top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full border border-[var(--line-strong)] bg-[var(--bg)] text-[13px] text-[var(--muted)] before:absolute before:top-1/2 before:h-9 before:w-3 before:-translate-y-1/2 before:content-[''] hover:text-[var(--text)] ${side === 'right' ? 'before:left-[-8px]' : 'before:right-[-8px]'} ${actionVis}`}
          style={side === 'right' ? { right: -30 } : { left: -30 }}
        >
          +
        </button>
      ))}

      {selected && !editing && (
        <button
          title="상세 열기 (⌘Enter)"
          aria-label="상세 열기"
          onPointerDown={(e) => e.stopPropagation()}
          onPointerEnter={showActions}
          onClick={(e) => {
            e.stopPropagation()
            openDetail(node.id)
          }}
          className={`absolute -top-2 -left-2 grid h-6 w-6 place-items-center rounded-full border border-[var(--line-strong)] text-[var(--muted)] ring-1 ring-[var(--line)] hover:text-[var(--text)] ${actionVis}`}
          style={{ background: box.color, color: '#1c1916' }}
        >
          <ExpandIcon />
        </button>
      )}

      {!editing && hasNodeDetail(node) && (
        <button
          title={`상세 내용 있음${node.attachments?.length ? ` · 첨부 ${node.attachments.length}` : ''} — 클릭해 열기`}
          aria-label="상세 내용 열기"
          onPointerDown={(e) => e.stopPropagation()}
          onPointerEnter={showActions}
          onClick={(e) => {
            e.stopPropagation()
            openDetail(node.id)
          }}
          className={`absolute -right-2 -bottom-2 flex items-center gap-1 rounded-full border border-[var(--line-strong)] bg-[var(--bg)] px-1.5 py-0.5 text-[10px] leading-4 text-[var(--muted)] shadow-sm hover:text-[var(--text)] ${actionVis}`}
        >
          <PaperclipIcon />
          {node.attachments?.length ? node.attachments.length : ''}
        </button>
      )}

      {selected && !editing && childCount > 0 && (
        <button
          title="접기/펼치기"
          onPointerDown={(e) => e.stopPropagation()}
          onPointerEnter={showActions}
          onClick={(e) => {
            e.stopPropagation()
            toggleCollapse()
          }}
          className={`absolute -top-2 -right-2 grid h-5 w-5 place-items-center rounded-full bg-[var(--bg)] text-[10px] text-[var(--muted)] ring-1 ring-[var(--line)] ${actionVis}`}
        >
          {node.collapsed ? '+' : '–'}
        </button>
      )}
    </div>
  )
}

function ExpandIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
    </svg>
  )
}

function PaperclipIcon() {
  return (
    <svg
      width="10"
      height="10"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />
    </svg>
  )
}
