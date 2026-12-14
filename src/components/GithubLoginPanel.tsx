import { useEffect, useRef, useState } from 'react'
import { canOAuthLogin, type DeviceSession } from '../lib/githubOAuth'
import { beginGithubLogin, completeGithubLogin, connectGithubVault, isAbort } from '../lib/vaultSync'

const TOKEN_URL = 'https://github.com/settings/tokens/new?scopes=gist&description=Lumen%20mindmap'

export function GithubLoginPanel() {
  const abortRef = useRef<AbortController | null>(null)
  const [token, setToken] = useState('')
  const [device, setDevice] = useState<DeviceSession | null>(null)
  const oauth = canOAuthLogin()
  const [tokenOpen, setTokenOpen] = useState(() => !oauth)

  useEffect(() => () => abortRef.current?.abort(), [])

  if (device) {
    return (
      <div>
        <div className="font-serif text-[28px] tracking-[0.18em] text-[var(--text)]">{device.userCode}</div>
        <div className="mt-3 flex flex-wrap gap-2">
          <a
            href={device.verificationUri}
            target="_blank"
            rel="noreferrer"
            className="rounded-xl bg-[var(--accent)] px-3 py-2 text-[13px] text-[#1c1916]"
          >
            GitHub에서 승인
          </a>
          <button
            onClick={() => {
              abortRef.current?.abort()
              setDevice(null)
            }}
            className="rounded-xl border border-[var(--line)] px-3 py-2 text-[13px] text-[var(--muted)]"
          >
            취소
          </button>
        </div>
      </div>
    )
  }

  return (
    <div>
      {oauth && (
        <button
          onClick={() => {
            abortRef.current?.abort()
            const ac = new AbortController()
            abortRef.current = ac
            void beginGithubLogin()
              .then(async (session) => {
                setDevice(session)
                void navigator.clipboard.writeText(session.userCode).catch(() => undefined)
                window.open(session.verificationUri, '_blank', 'noreferrer')
                await completeGithubLogin(session, ac.signal)
                setDevice(null)
              })
              .catch((err) => {
                if (isAbort(err)) setDevice(null)
              })
          }}
          className="w-full rounded-xl bg-[var(--accent)] px-3 py-2.5 text-[13px] text-[#1c1916]"
        >
          GitHub으로 로그인
        </button>
      )}
      {oauth && (
        <button
          onClick={() => setTokenOpen((open) => !open)}
          className="mt-3 block text-[12px] text-[var(--faint)] hover:text-[var(--muted)]"
        >
          {tokenOpen ? '토큰 숨기기' : '토큰으로'}
        </button>
      )}
      {tokenOpen && (
        <div className={oauth ? 'mt-3' : undefined}>
          <a href={TOKEN_URL} target="_blank" rel="noreferrer" className="inline-block text-[12px] text-[var(--accent)] hover:underline">
            GitHub에서 토큰 만들기
          </a>
          <div className="mt-2 flex gap-2">
            <input
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="ghp_… 또는 github_pat_…"
              className="min-w-0 flex-1 rounded-xl border border-[var(--line)] bg-transparent px-3 py-2 text-[13px] outline-none"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && token.trim()) void connectGithubVault(token).then(() => setToken(''))
              }}
            />
            <button
              onClick={() => {
                if (!token.trim()) return
                void connectGithubVault(token).then(() => setToken(''))
              }}
              className="rounded-xl bg-[var(--accent)] px-3 py-2 text-[13px] text-[#1c1916]"
            >
              로그인
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
