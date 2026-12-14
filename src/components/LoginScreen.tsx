import { useEffect, useState } from 'react'
import { useGate } from '../gateStore'

export function LoginScreen() {
  const unlocked = useGate((s) => s.unlocked)
  const unlock = useGate((s) => s.unlock)
  const [error, setError] = useState<string | null>(null)
  const [gateReady, setGateReady] = useState(() => useGate.persist.hasHydrated())

  useEffect(() => {
    if (useGate.persist.hasHydrated()) setGateReady(true)
    return useGate.persist.onFinishHydration(() => setGateReady(true))
  }, [])

  if (!gateReady || unlocked) {
    return (
      <div className="relative grid h-full place-items-center">
        <p className="text-[14px] text-[var(--muted)]">확인하는 중…</p>
        <div className="grain" />
      </div>
    )
  }

  return (
    <div className="relative flex h-full items-center justify-center px-6">
      <form
        className="w-full max-w-[420px]"
        onSubmit={(e) => {
          e.preventDefault()
          const value = String(new FormData(e.currentTarget).get('password') ?? '')
          if (unlock(value.trim())) {
            setError(null)
            return
          }
          setError('비밀번호가 다릅니다')
        }}
      >
        <div className="mb-8 flex items-center gap-3">
          <div
            className="grid h-10 w-10 place-items-center rounded-2xl"
            style={{ background: 'color-mix(in srgb, var(--accent) 18%, transparent)', color: 'var(--accent)' }}
          >
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <circle cx="9" cy="9" r="2.3" fill="currentColor" />
              <path d="M11.3 9H16M2 9h4.7M9 2v3.4M9 12.6V16" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            </svg>
          </div>
          <div>
            <div className="font-serif text-[22px] leading-none tracking-tight">Lumen</div>
            <div className="mt-1 text-[11px] tracking-[0.18em] text-[var(--muted)] uppercase">생각의 지도</div>
          </div>
        </div>

        <div className="flex gap-2">
          <input
            name="password"
            type="password"
            autoFocus
            onChange={() => {
              if (error) setError(null)
            }}
            className="min-w-0 flex-1 rounded-xl border border-[var(--line)] bg-[var(--elev)] px-3 py-2.5 text-[13px] outline-none"
          />
          <button type="submit" className="rounded-xl bg-[var(--accent)] px-3 py-2.5 text-[13px] text-[#1c1916]">
            로그인
          </button>
        </div>
        {error && <div className="mt-3 text-[13px] text-[#e08a6a]">{error}</div>}
      </form>
      <div className="grain" />
    </div>
  )
}
