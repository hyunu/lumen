import { create } from 'zustand'
import { persist } from 'zustand/middleware'

type GateState = {
  unlocked: boolean
  unlock: (password: string) => boolean
  lock: () => void
}

export const useGate = create<GateState>()(
  persist(
    (set) => ({
      unlocked: false,
      unlock: (password) => {
        const expected = import.meta.env.VITE_APP_PASSWORD?.trim()
        if (!expected || password !== expected) return false
        set({ unlocked: true })
        return true
      },
      lock: () => set({ unlocked: false }),
    }),
    {
      name: 'lumen-gate',
      partialize: (s) => ({ unlocked: s.unlocked }),
    },
  ),
)
