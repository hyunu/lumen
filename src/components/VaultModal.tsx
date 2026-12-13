import { useEffect, useRef, useState } from 'react'
import { canOAuthLogin, type DeviceSession } from '../lib/githubOAuth'
import {
  beginGithubLogin,
  completeGithubLogin,
  connectExistingVault,
  connectGithubVault,
  connectNewVault,
  disconnectGithubVault,
  disconnectVault,
  exportVaultDownload,
  importVaultText,
  isAbort,
  requestVaultPermission,
} from '../lib/vaultSync'
import { currentHandle } from '../lib/vault'
import { useStore } from '../store'
import { useVault } from '../vaultStore'
import { Modal } from './HelpOverlay'

const TOKEN_URL = 'https://github.com/settings/tokens/new?scopes=gist&description=Lumen%20mindmap'

export function VaultModal() {
  const setOverlay = useStore((s) => s.setOverlay)
  const phase = useVault((s) => s.phase)
  const fileName = useVault((s) => s.fileName)
  const githubUrl = useVault((s) => s.githubUrl)
  const githubLogin = useVault((s) => s.githubLogin)
  const lastSavedAt = useVault((s) => s.lastSavedAt)
  const error = useVault((s) => s.error)
  const pickerAvailable = useVault((s) => s.pickerAvailable)
  const inputRef = useRef<HTMLInputElement>(null)
  const abortRef = useRef<AbortController | null>(null)
  const [token, setToken] = useState('')
  const [device, setDevice] = useState<DeviceSession | null>(null)
  const [tokenOpen, setTokenOpen] = useState(() => !canOAuthLogin())
  const connected = phase === 'saved' || phase === 'saving' || phase === 'needs-permission' || (phase === 'error' && Boolean(fileName || githubUrl))
  const fileConnected = Boolean(currentHandle())
  const oauth = canOAuthLogin()

  useEffect(() => () => abortRef.current?.abort(), [])

  const onImport = async (file: File) => {
    try {
      await importVaultText(await file.text())
      setOverlay('none')
    } catch (err) {
      useVault.getState().set({
        error: err instanceof Error ? err.message : '가져오기에 실패했습니다',
        phase: 'error',
      })
    }
  }

  return (
    <Modal onClose={() => setOverlay('none')}>
      <div className="max-h-[min(72vh,760px)] overflow-y-auto pr-1 scrollbar-thin">
        <div className="mb-6">
          <div className="text-[11px] tracking-[0.2em] text-[var(--muted)] uppercase">Vault</div>
          <h2 className="mt-1 font-serif text-[28px] tracking-tight">잃어버리지 않는 곳</h2>
          <p className="mt-3 max-w-[42rem] text-[14px] leading-relaxed text-[var(--muted)]">
            <strong className="font-medium text-[var(--text)]">GitHub private Gist</strong>가 가장 잘 맞습니다. 무료이고,
            수정 기록이 남으며 다른 맥·브라우저에서도 그대로 복원됩니다. iCloud 파일은 이 컴퓨터용 보조 사본으로 두면 됩니다.
          </p>
        </div>

        <div className="mb-5 rounded-2xl border border-[var(--line)] bg-[var(--elev)] px-4 py-3 text-[13px]">
          {connected && (fileName || githubUrl) ? (
            <div className="flex items-center justify-between gap-3">
              <span>
                연결됨 · <span className="text-[var(--text)]">{fileName}</span>
                {lastSavedAt ? (
                  <span className="text-[var(--muted)]"> · {new Date(lastSavedAt).toLocaleString('ko-KR')}</span>
                ) : null}
              </span>
              <span className="text-[var(--muted)]">{statusLabel(phase)}</span>
            </div>
          ) : (
            <span className="text-[var(--muted)]">지금은 이 브라우저에만 있습니다</span>
          )}
          {githubUrl && (
            <a
              href={githubUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-1 block text-[12px] text-[var(--accent)] hover:underline"
            >
              Gist 열기
            </a>
          )}
          {error && <div className="mt-2 text-[#e08a6a]">{error}</div>}
        </div>

        <section className="mb-6">
          <div className="mb-2 text-[12px] tracking-[0.16em] text-[var(--faint)] uppercase">GitHub</div>
          {githubUrl ? (
            <div className="flex items-center justify-between gap-3">
              <span className="text-[13px] text-[var(--muted)]">
                {githubLogin ? `${githubLogin} 계정으로 로그인됨` : 'GitHub에 연결됨'}
              </span>
              <button
                onClick={() => void disconnectGithubVault()}
                className="text-[12px] text-[var(--faint)] hover:text-[var(--muted)]"
              >
                로그아웃
              </button>
            </div>
          ) : (
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--elev)] p-4">
              {device ? (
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
              ) : (
                <>
                  <p className="text-[13px] leading-relaxed text-[var(--muted)]">
                    GitHub 계정으로 로그인하면 비공개 Gist에 자동 저장됩니다.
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
                      className="mt-3 rounded-xl bg-[var(--accent)] px-3 py-2 text-[13px] text-[#1c1916]"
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
                      <a
                        href={TOKEN_URL}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-block text-[12px] text-[var(--accent)] hover:underline"
                      >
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
                          연결
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </section>

        {phase === 'needs-permission' && (
          <button
            onClick={() => void requestVaultPermission()}
            className="mb-3 w-full rounded-2xl bg-[var(--accent)] px-4 py-3 text-sm text-[#1c1916]"
          >
            파일 접근 허용
          </button>
        )}

        <div className="mb-2 text-[12px] tracking-[0.16em] text-[var(--faint)] uppercase">이 컴퓨터 파일</div>
        <div className="grid gap-2 sm:grid-cols-2">
          {pickerAvailable ? (
            <>
              <Action
                title="새 파일로 연결"
                hint="Drive 또는 iCloud 폴더"
                onClick={() => void connectNewVault()}
              />
              <Action title="기존 파일 열기" hint="이미 만들어 둔 JSON" onClick={() => void connectExistingVault()} />
            </>
          ) : (
            <div className="sm:col-span-2 rounded-2xl border border-[var(--line)] px-4 py-3 text-[13px] text-[var(--muted)]">
              이 브라우저는 폴더에 직접 쓰지 못합니다. Chrome에서 열면 파일 사본도 둘 수 있습니다.
            </div>
          )}
          <Action title="백업 다운로드" hint="언제든 사본을 남깁니다" onClick={exportVaultDownload} />
          <Action title="파일에서 복원" hint="JSON을 이 앱으로 가져오기" onClick={() => inputRef.current?.click()} />
        </div>

        {fileConnected && (
          <button
            onClick={() => void disconnectVault()}
            className="mt-4 text-[12px] text-[var(--faint)] hover:text-[var(--muted)]"
          >
            파일 연결 해제 · GitHub는 그대로 둡니다
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const file = e.currentTarget.files?.[0]
          e.currentTarget.value = ''
          if (file) void onImport(file)
        }}
      />
    </Modal>
  )
}

function Action({ title, hint, onClick }: { title: string; hint: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="rounded-2xl border border-[var(--line)] bg-[var(--elev)] px-4 py-3.5 text-left transition hover:border-[var(--line-strong)]"
    >
      <div className="text-sm text-[var(--text)]">{title}</div>
      <div className="mt-1 text-[12px] text-[var(--muted)]">{hint}</div>
    </button>
  )
}

function statusLabel(phase: string): string {
  if (phase === 'saving') return '저장 중'
  if (phase === 'saved') return '저장됨'
  if (phase === 'error') return '오류'
  if (phase === 'needs-permission') return '권한 필요'
  if (phase === 'connecting') return '연결 중'
  return ''
}
