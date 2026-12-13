import { useEffect } from 'react'
import { bootVault, flushVault, scheduleVaultSave } from '../lib/vaultSync'
import { useStore } from '../store'

export function useVaultSync() {
  useEffect(() => {
    const start = () => {
      void bootVault()
    }
    if (useStore.persist.hasHydrated()) start()
    const unsubHydrate = useStore.persist.onFinishHydration(start)

    const unsub = useStore.subscribe((state, prev) => {
      if (
        state.projects === prev.projects &&
        state.activeProjectId === prev.activeProjectId &&
        state.theme === prev.theme &&
        state.fontId === prev.fontId &&
        state.sidebarCollapsed === prev.sidebarCollapsed
      ) {
        return
      }
      scheduleVaultSave()
    })

    const onHide = () => {
      if (document.visibilityState === 'hidden') void flushVault()
    }
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', () => {
      void flushVault()
    })

    return () => {
      unsubHydrate()
      unsub()
      document.removeEventListener('visibilitychange', onHide)
    }
  }, [])
}
