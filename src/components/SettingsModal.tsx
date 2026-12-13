import { FONTS, THEMES } from '../lib/appearance'
import { useStore } from '../store'
import { Modal } from './HelpOverlay'

export function SettingsModal() {
  const theme = useStore((s) => s.theme)
  const fontId = useStore((s) => s.fontId)
  const setTheme = useStore((s) => s.setTheme)
  const setFont = useStore((s) => s.setFont)
  const setOverlay = useStore((s) => s.setOverlay)

  return (
    <Modal onClose={() => setOverlay('none')}>
      <div className="max-h-[min(72vh,760px)] overflow-y-auto pr-1 scrollbar-thin">
      <div className="mb-6 flex items-end justify-between">
        <div>
          <div className="text-[11px] tracking-[0.2em] text-[var(--muted)] uppercase">Settings</div>
          <h2 className="mt-1 font-serif text-[28px] tracking-tight">보기</h2>
        </div>
        <kbd>⌘,</kbd>
      </div>

      <section className="mb-8">
        <div className="mb-3 text-[12px] tracking-[0.16em] text-[var(--faint)] uppercase">테마</div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {THEMES.map((item) => {
            const active = item.id === theme
            return (
              <button
                key={item.id}
                onClick={() => setTheme(item.id)}
                className={`rounded-2xl border px-3 py-3 text-left transition ${
                  active ? 'border-transparent' : 'border-[var(--line)] hover:border-[var(--line-strong)]'
                }`}
                style={
                  active
                    ? { boxShadow: `0 0 0 1px var(--bg), 0 0 0 3px ${item.accent}` }
                    : undefined
                }
              >
                <Swatch bg={item.bg} soft={item.soft} text={item.text} accent={item.accent} />
                <div className="mt-2.5 text-[13px] text-[var(--text)]">{item.name}</div>
                <div className="text-[11px] text-[var(--muted)]">{item.hint}</div>
              </button>
            )
          })}
        </div>
      </section>

      <section>
        <div className="mb-3 text-[12px] tracking-[0.16em] text-[var(--faint)] uppercase">글꼴</div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {FONTS.map((item) => {
            const active = item.id === fontId
            return (
              <button
                key={item.id}
                onClick={() => setFont(item.id)}
                className={`rounded-2xl border px-3 py-3 text-left transition ${
                  active ? 'border-[var(--line-strong)] bg-[var(--elev-strong)]' : 'border-[var(--line)] hover:border-[var(--line-strong)]'
                }`}
              >
                <div
                  className="text-[18px] leading-tight tracking-tight"
                  style={{ fontFamily: item.rootStack, fontWeight: 600 }}
                >
                  생각의 지도
                </div>
                <div className="mt-1 text-[13px]" style={{ fontFamily: item.nodeStack }}>
                  가지를 빠르게 펼치다 · {item.name}
                </div>
                <div className="mt-2 text-[11px] text-[var(--muted)]">{item.hint}</div>
              </button>
            )
          })}
        </div>
      </section>
      </div>
    </Modal>
  )
}

function Swatch({ bg, soft, text, accent }: { bg: string; soft: string; text: string; accent: string }) {
  return (
    <div className="flex h-12 overflow-hidden rounded-xl" style={{ background: bg }}>
      <div className="w-1/3" style={{ background: soft }} />
      <div className="flex flex-1 items-center justify-end gap-1.5 px-2.5">
        <span className="h-2 w-2 rounded-full" style={{ background: text }} />
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: accent }} />
      </div>
    </div>
  )
}
