import { useEffect, useRef } from 'react'
import { useStore } from '../store'
import type { LayoutBox, MapNode, Side } from '../types'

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
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!editing) return
    const el = inputRef.current
    if (!el) return
    el.focus()
    el.select()
  }, [editing])

  const outward: Side = node.side === 'left' ? 'left' : 'right'
  const plusSides: Side[] = isRoot ? ['left', 'right'] : [outward]

  return (
    <div
      data-node={node.id}
      className="absolute pointer-events-auto"
      style={{
        transform: `translate(${box.x}px, ${box.y}px)`,
        width: box.width,
        height: box.height,
        opacity: dimmed ? 0.38 : 1,
        transition: 'transform 0.38s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease',
        zIndex: selected || editing ? 5 : 2,
      }}
    >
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
        {editing ? (
          <input
            ref={inputRef}
            defaultValue={node.text}
            className={`h-full w-full bg-transparent outline-none ${isRoot ? 'text-center font-serif text-[22px]' : 'text-[14.5px]'}`}
            onPointerDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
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
        ) : (
          <span
            title={node.text}
            className={`w-full truncate ${isRoot ? 'text-center font-serif text-[22px] tracking-tight' : 'text-[14.5px] font-medium'} ${
              node.text ? '' : 'text-[var(--faint)]'
            }`}
          >
            {node.text || '아이디어'}
          </span>
        )}

        {node.collapsed && childCount > 0 && (
          <span
            className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full px-1.5 text-[10px] leading-5"
            style={{ background: box.color, color: '#1c1916' }}
          >
            {childCount}
          </span>
        )}
      </button>

      {selected && !editing && plusSides.map((side) => (
        <button
          key={side}
          title={side === 'left' ? '왼쪽 가지' : '자식 추가'}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation()
            addChild(isRoot ? side : undefined)
          }}
          className="absolute top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full border border-[var(--line-strong)] bg-[var(--bg)] text-[13px] text-[var(--muted)] hover:text-[var(--text)]"
          style={side === 'right' ? { right: -30 } : { left: -30 }}
        >
          +
        </button>
      ))}

      {selected && !editing && childCount > 0 && (
        <button
          title="접기/펼치기"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation()
            toggleCollapse()
          }}
          className="absolute -top-2 -right-2 grid h-5 w-5 place-items-center rounded-full bg-[var(--bg)] text-[10px] text-[var(--muted)] ring-1 ring-[var(--line)]"
        >
          {node.collapsed ? '+' : '–'}
        </button>
      )}
    </div>
  )
}
