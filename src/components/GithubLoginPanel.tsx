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
        <p className="text-[13px] leading-relaxed text-[var(--muted)]">
          GitHub에서 아래 코드를 입력하면 로그인됩니다. 코드는 클립보드에 복사해 두었습니다.
        </p>
        <div className="mt-3 font-serif text-[28px] tracking-[0.18em] text-[var(--text)]">{device.userCode}</div>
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
      <p className="text-[13px] leading-relaxed text-[var(--muted)]">
        GitHub 계정으로 로그인한 뒤에만 지도를 엽니다. 내용은 비공개 Gist에 저장됩니다.
      </p>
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
          className="mt-4 w-full rounded-xl bg-[var(--accent)] px-3 py-2.5 text-[13px] text-[#1c1916]"
        >
          GitHub으로 로그인
        </button>
      )}
      <button
        onClick={() => setTokenOpen((open) => !open)}
        className={`mt-3 block text-[12px] hover:text-[var(--muted)] ${oauth ? 'text-[var(--faint)]' : 'text-[var(--text)]'}`}
      >
        {oauth ? (tokenOpen ? '토큰 입력 숨기기' : '토큰으로 연결') : '개인 토큰으로 로그인'}
      </button>
      {tokenOpen && (
        <div className="mt-3">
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
