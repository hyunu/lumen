import type { ReactNode } from 'react'
import { useStore } from '../store'

const GROUPS = [
  {
    title: '전개',
    items: [
      ['Tab', '자식 노드'],
      ['Enter', '형제 노드'],
      ['Shift + Enter', '위에 형제'],
      ['Shift + Tab', '루트에서 왼쪽 가지'],
      ['F2 / 더블클릭', '편집'],
      ['⌘ Enter', '노드 상세 열기'],
      ['Esc', '상세 닫기'],
      ['Backspace', '삭제'],
    ],
  },
  {
    title: '이동 · 구조',
    items: [
      ['↑ ↓ ← →', '노드 이동'],
      ['⌘ ↑ / ⌘ ↓', '형제 순서'],
      ['⌘ ]', '들여쓰기'],
      ['⌘ [', '내어쓰기'],
      ['⌘ ← / ⌘ →', '가지 방향'],
      ['⌘ .', '접기 / 펼치기'],
    ],
  },
  {
    title: '보기 · 프로젝트',
    items: [
      ['⌘ N', '새 프로젝트'],
      ['⌘ F', '노드 검색'],
      ['⌘ K', '명령 팔레트'],
      ['+ / ⌘ +', '확대'],
      ['− / ⌘ −', '축소'],
      ['⌘ 0', '화면에 맞추기'],
      ['⌘ Z / ⇧⌘ Z', '실행 취소 / 다시'],
      ['⌘ S', '저장소'],
      ['⌘ ,', '설정'],
      ['트랙패드 핀치', '확대·축소'],
      ['두 손가락 스크롤', '캔버스 이동'],
      ['Space + 드래그', '캔버스 이동'],
    ],
  },
]

export function HelpOverlay() {
  const setOverlay = useStore((s) => s.setOverlay)
  return (
    <Modal onClose={() => setOverlay('none')}>
      <div className="mb-6 flex items-end justify-between">
        <div>
          <div className="text-[11px] tracking-[0.2em] text-[var(--muted)] uppercase">Keyboard</div>
          <h2 className="mt-1 font-serif text-[28px] tracking-tight">손에서 떠나지 않게</h2>
        </div>
        <kbd>Esc</kbd>
      </div>
      <div className="grid gap-8 sm:grid-cols-3">
        {GROUPS.map((group) => (
          <div key={group.title}>
            <div className="mb-3 text-[12px] tracking-[0.16em] text-[var(--faint)] uppercase">{group.title}</div>
            <ul className="space-y-2">
              {group.items.map(([key, label]) => (
                <li key={label} className="flex items-center justify-between gap-3 text-[13px]">
                  <span className="text-[var(--muted)]">{label}</span>
                  <span className="rounded-lg border border-[var(--line)] px-2 py-0.5 text-[11px] text-[var(--text)]">
                    {key}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Modal>
  )
}

export function Modal({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  return (
    <div className="absolute inset-0 z-30 grid place-items-center bg-black/35 p-6 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-full max-w-3xl rounded-[28px] border border-[var(--line)] bg-[color-mix(in_srgb,var(--bg)_92%,transparent)] p-8 shadow-[var(--shadow)]"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  )
}
