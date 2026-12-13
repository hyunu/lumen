import { useEffect } from 'react'
import { Canvas } from './components/Canvas'
import { CommandPalette } from './components/CommandPalette'
import { HelpOverlay } from './components/HelpOverlay'
import { HintBar } from './components/HintBar'
import { SearchModal } from './components/SearchModal'
import { SettingsModal } from './components/SettingsModal'
import { Sidebar } from './components/Sidebar'
import { TopBar } from './components/TopBar'
import { VaultModal } from './components/VaultModal'
import { useHotkeys } from './hooks/useHotkeys'
import { useVaultSync } from './hooks/useVaultSync'
import { applyAppearance } from './lib/appearance'
import { useStore } from './store'

export default function App() {
  const theme = useStore((s) => s.theme)
  const fontId = useStore((s) => s.fontId)
  const overlay = useStore((s) => s.overlay)
  const accent = useStore((s) => s.active()?.color ?? '#e2b15a')
  useHotkeys()
  useVaultSync()

  useEffect(() => {
    applyAppearance(theme, fontId)
    document.documentElement.style.setProperty('--accent', accent)
  }, [theme, fontId, accent])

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
      </main>
      <div className="grain" />
    </div>
  )
}
