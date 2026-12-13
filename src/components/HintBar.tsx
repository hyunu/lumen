import { useStore } from '../store'

export function HintBar() {
  const editing = useStore((s) => s.editingId)
  const items = editing
    ? [
        { keys: ['Tab'], label: '자식' },
        { keys: ['Enter'], label: '형제' },
        { keys: ['Esc'], label: '취소' },
      ]
    : [
        { keys: ['Tab'], label: '자식' },
        { keys: ['Enter'], label: '형제' },
        { keys: ['F2'], label: '편집' },
        { keys: ['⌫'], label: '삭제' },
        { keys: ['?'], label: '단축키' },
      ]

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-5 z-10 flex justify-center">
      <div className="flex items-center gap-3 rounded-full border border-[var(--line)] bg-[color-mix(in_srgb,var(--bg)_80%,transparent)] px-4 py-2 text-[12px] text-[var(--muted)] backdrop-blur-xl">
        {items.map((item) => (
          <span key={item.label} className="flex items-center gap-1.5">
            {item.keys.map((k) => (
              <kbd key={k}>{k}</kbd>
            ))}
            <span>{item.label}</span>
          </span>
        ))}
      </div>
    </div>
  )
}
