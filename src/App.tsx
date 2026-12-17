import { useEffect } from 'react'
import { Canvas } from './components/Canvas'
import { CommandPalette } from './components/CommandPalette'
import { HelpOverlay } from './components/HelpOverlay'
import { HintBar } from './components/HintBar'
import { LoginScreen } from './components/LoginScreen'
import { NodeDetailPanel } from './components/NodeDetailPanel'
import { SearchModal } from './components/SearchModal'
import { SettingsModal } from './components/SettingsModal'
import { Sidebar } from './components/Sidebar'
import { TopBar } from './components/TopBar'
import { VaultModal } from './components/VaultModal'
import { useHotkeys } from './hooks/useHotkeys'
import { useVaultSync } from './hooks/useVaultSync'
import { applyAppearance } from './lib/appearance'
import { useGate } from './gateStore'
import { useStore } from './store'
import { useVault } from './vaultStore'

export default function App() {
  const theme = useStore((s) => s.theme)
  const fontId = useStore((s) => s.fontId)
  const overlay = useStore((s) => s.overlay)
  const detailNodeId = useStore((s) => s.detailNodeId)
  const accent = useStore((s) => s.active()?.color ?? '#e2b15a')
  const booted = useVault((s) => s.booted)
  const unlocked = useGate((s) => s.unlocked)
  useHotkeys()
  useVaultSync()

  useEffect(() => {
    applyAppearance(theme, fontId)
    document.documentElement.style.setProperty('--accent', accent)
  }, [theme, fontId, accent])

  if (!unlocked || !booted) return <LoginScreen />

  return (
    <div className="flex h-full">
      <Sidebar />
      <main className="relative min-w-0 flex-1">
        <Canvas />
        <TopBar />
        <HintBar />
        {overlay === 'help' && <HelpOverlay />}
        {overlay === 'command' && <CommandPalette />}
        {overlay === 'search' && <SearchModal />}
        {overlay === 'vault' && <VaultModal />}
        {overlay === 'settings' && <SettingsModal />}
        {detailNodeId && <NodeDetailPanel key={detailNodeId} />}
      </main>
      <div className="grain" />
    </div>
  )
}
