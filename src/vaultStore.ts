import { create } from 'zustand'

export type VaultPhase = 'local' | 'needs-permission' | 'connecting' | 'saving' | 'saved' | 'error'

type VaultState = {
  booted: boolean
  phase: VaultPhase
  fileName: string | null
  githubUrl: string | null
  githubLogin: string | null
  githubAvatar: string | null
  lastSavedAt: number | null
  error: string | null
  pickerAvailable: boolean
  set: (patch: Partial<Omit<VaultState, 'set'>>) => void
}

export const useVault = create<VaultState>((set) => ({
  booted: false,
  phase: 'local',
  fileName: null,
  githubUrl: null,
  githubLogin: null,
  githubAvatar: null,
  lastSavedAt: null,
  error: null,
  pickerAvailable: false,
  set: (patch) => set(patch),
}))

export function isSignedIn(state: Pick<VaultState, 'githubLogin' | 'githubUrl'>): boolean {
  return Boolean(state.githubLogin || state.githubUrl)
}
