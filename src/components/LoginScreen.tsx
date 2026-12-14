import { useVault } from '../vaultStore'
import { GithubLoginPanel } from './GithubLoginPanel'

export function LoginScreen() {
  const booted = useVault((s) => s.booted)
  const error = useVault((s) => s.error)

  return (
    <div className="relative flex h-full items-center justify-center px-6">
      <div className="w-full max-w-[420px]">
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

        {!booted ? (
          <p className="text-[14px] text-[var(--muted)]">확인하는 중…</p>
        ) : (
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--elev)] p-4">
            <GithubLoginPanel />
            {error && <div className="mt-3 text-[13px] text-[#e08a6a]">{error}</div>}
          </div>
        )}
      </div>
      <div className="grain" />
    </div>
  )
}
