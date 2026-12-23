import { useRef } from 'react'
import {
  connectExistingVault,
  connectNewVault,
  disconnectGithubVault,
  disconnectVault,
  exportVaultDownload,
  importVaultText,
  requestVaultPermission,
} from '../lib/vaultSync'
import { currentHandle } from '../lib/vault'
import { useStore } from '../store'
import { useVault } from '../vaultStore'
import { GithubLoginPanel } from './GithubLoginPanel'
import { Modal } from './HelpOverlay'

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
  const connected = phase === 'saved' || phase === 'saving' || phase === 'needs-permission' || (phase === 'error' && Boolean(fileName || githubUrl))
  const fileConnected = Boolean(currentHandle())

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
          <h2 className="mt-1 font-serif text-[28px] tracking-tight">저장소</h2>
        </div>

        {(connected && (fileName || githubUrl) || error) && (
          <div className="mb-5 rounded-2xl border border-[var(--line)] bg-[var(--elev)] px-4 py-3 text-[13px]">
            {connected && (fileName || githubUrl) ? (
              <div className="flex items-center justify-between gap-3">
                <span>
                  <span className="text-[var(--text)]">{fileName}</span>
                  {lastSavedAt ? (
                    <span className="text-[var(--muted)]"> · {new Date(lastSavedAt).toLocaleString('ko-KR')}</span>
                  ) : null}
                </span>
                <span className="text-[var(--muted)]">{statusLabel(phase)}</span>
              </div>
            ) : null}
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
        )}

        <section className="mb-6">
          <div className="mb-2 text-[12px] tracking-[0.16em] text-[var(--faint)] uppercase">GitHub</div>
          {githubUrl ? (
            <div className="flex items-center justify-between gap-3">
              <span className="text-[13px] text-[var(--muted)]">
                {githubLogin ?? 'GitHub'}
              </span>
              <button
                onClick={() => void disconnectGithubVault()}
                className="text-[12px] text-[var(--faint)] hover:text-[var(--muted)]"
              >
                연결 해제
              </button>
            </div>
          ) : (
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--elev)] p-4">
              <GithubLoginPanel />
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
              <Action title="새 파일" hint="Drive · iCloud" onClick={() => void connectNewVault()} />
              <Action title="파일 열기" hint="JSON" onClick={() => void connectExistingVault()} />
            </>
          ) : (
            <div className="sm:col-span-2 rounded-2xl border border-[var(--line)] px-4 py-3 text-[13px] text-[var(--muted)]">
              이 브라우저는 폴더에 직접 쓰지 못합니다. Chrome에서 열면 파일 사본도 둘 수 있습니다.
            </div>
          )}
          <Action title="내려받기" hint="JSON" onClick={exportVaultDownload} />
          <Action title="가져오기" hint="JSON" onClick={() => inputRef.current?.click()} />
        </div>

        {fileConnected && (
          <button
            onClick={() => void disconnectVault()}
            className="mt-4 text-[12px] text-[var(--faint)] hover:text-[var(--muted)]"
          >
            파일 연결 해제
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
