import { useStore } from '../store'
import { useVault } from '../vaultStore'

export function VaultChip() {
  const setOverlay = useStore((s) => s.setOverlay)
  const phase = useVault((s) => s.phase)
  const fileName = useVault((s) => s.fileName)
  const githubUrl = useVault((s) => s.githubUrl)

  const label =
    phase === 'saving'
      ? '저장 중'
      : phase === 'saved'
        ? githubUrl
          ? 'GitHub'
          : '클라우드'
        : phase === 'needs-permission'
          ? '권한 필요'
          : phase === 'error'
            ? '저장 실패'
            : '브라우저만'

  const warn = phase === 'local' || phase === 'error' || phase === 'needs-permission'

  return (
    <button
      title={fileName ? `${fileName}에 저장` : 'GitHub Gist 또는 클라우드 파일에 저장하세요'}
      onClick={() => setOverlay('vault')}
      className="flex items-center gap-2 rounded-2xl border border-[var(--line)] bg-[color-mix(in_srgb,var(--bg)_78%,transparent)] px-3 py-1.5 text-[12px] text-[var(--muted)] backdrop-blur-xl hover:text-[var(--text)]"
    >
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ background: warn ? '#e08a6a' : 'var(--accent)' }}
      />
      {label}
    </button>
  )
}
