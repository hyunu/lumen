import { useEffect } from 'react'
import { zoomToward, ZOOM_STEP } from '../lib/camera'
import { isComposingEvent, isMod } from '../lib/isMod'
import { currentHandle } from '../lib/vault'
import { flushVault } from '../lib/vaultSync'
import { useStore } from '../store'
import { useGate } from '../gateStore'

function applyZoom(factor: number): void {
  const state = useStore.getState()
  const next = zoomToward(state.pan, state.zoom, factor)
  state.setPanZoom(next.pan, next.zoom)
}

function isZoomIn(e: KeyboardEvent): boolean {
  return e.code === 'Equal' || e.code === 'NumpadAdd' || e.key === '=' || e.key === '+'
}

function isZoomOut(e: KeyboardEvent): boolean {
  return e.code === 'Minus' || e.code === 'NumpadSubtract' || e.key === '-' || e.key === '_'
}

function isFit(e: KeyboardEvent): boolean {
  return e.code === 'Digit0' || e.code === 'Numpad0' || e.key === '0'
}

export function useHotkeys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const state = useStore.getState()
      if (isComposingEvent(e)) return
      if (!useGate.getState().unlocked) return

      if (e.key === 'Escape') {
        if (state.detailNodeId) {
          // 첨부 미리보기가 열려 있으면 미리보기만 닫도록 패널 핸들러에 맡긴다.
          if (document.querySelector('[data-attachment-preview]')) return
          // 제목 입력 중 Esc는 패널을 닫지 않고 blur로 확정한다
          if ((e.target as HTMLElement | null)?.tagName === 'INPUT') return
          state.closeDetail()
          e.preventDefault()
          return
        }
        if (state.overlay !== 'none') {
          state.setOverlay('none')
          e.preventDefault()
          return
        }
        if (state.editingId) return
        state.select(state.selectedId)
        return
      }

      const mod = isMod(e)

      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault()
        if (state.overlay === 'vault') return
        if (currentHandle()) void flushVault()
        else state.setOverlay('vault')
        return
      }
      if (mod && e.key === ',') {
        e.preventDefault()
        state.setOverlay(state.overlay === 'settings' ? 'none' : 'settings')
        return
      }
      if (mod && isZoomIn(e)) {
        e.preventDefault()
        applyZoom(ZOOM_STEP)
        return
      }
      if (mod && isZoomOut(e)) {
        e.preventDefault()
        applyZoom(1 / ZOOM_STEP)
        return
      }
      if (mod && isFit(e)) {
        e.preventDefault()
        state.requestFit()
        return
      }

      if (state.overlay !== 'none') return
      if (state.detailNodeId) return
      if (state.editingId) return

      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return

      if (!mod && isZoomIn(e)) {
        e.preventDefault()
        applyZoom(ZOOM_STEP)
        return
      }
      if (!mod && isZoomOut(e)) {
        e.preventDefault()
        applyZoom(1 / ZOOM_STEP)
        return
      }

      if (mod && e.key === 'Enter') {
        e.preventDefault()
        state.openDetail()
        return
      }
      if (mod && e.key.toLowerCase() === 'n') {
        e.preventDefault()
        state.createProject()
        return
      }
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        state.setOverlay('command')
        return
      }
      if (mod && e.key.toLowerCase() === 'f') {
        e.preventDefault()
        state.setOverlay('search')
        return
      }
      if (mod && e.key === '\\') {
        e.preventDefault()
        state.toggleSidebar()
        return
      }
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) state.redo()
        else state.undo()
        return
      }
      if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault()
        state.duplicateSubtree()
        return
      }
      if (mod && e.shiftKey && e.key.toLowerCase() === 'c') {
        e.preventDefault()
        void state.copyOutline()
        return
      }
      if (!mod && (e.key === '?' || (e.shiftKey && e.key === '/'))) {
        e.preventDefault()
        state.setOverlay('help')
        return
      }

      if (!state.selectedId) return

      if (e.key === 'Tab') {
        e.preventDefault()
        state.addChild(e.shiftKey ? 'left' : 'right')
        return
      }
      if (e.key === 'Enter') {
        e.preventDefault()
        state.addSibling(e.shiftKey)
        return
      }
      if (e.key === 'F2') {
        e.preventDefault()
        state.startEdit(state.selectedId)
        return
      }
      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault()
        state.deleteSelected()
        return
      }
      if (mod && e.key === '.') {
        e.preventDefault()
        state.toggleCollapse()
        return
      }
      if (mod && e.key === ']') {
        e.preventDefault()
        state.indent()
        return
      }
      if (mod && e.key === '[') {
        e.preventDefault()
        state.outdent()
        return
      }
      if (mod && e.key === 'ArrowUp') {
        e.preventDefault()
        state.reorder(-1)
        return
      }
      if (mod && e.key === 'ArrowDown') {
        e.preventDefault()
        state.reorder(1)
        return
      }
      if (mod && e.key === 'ArrowLeft') {
        e.preventDefault()
        state.flipSide('left')
        return
      }
      if (mod && e.key === 'ArrowRight') {
        e.preventDefault()
        state.flipSide('right')
        return
      }
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        const dir = e.key.replace('Arrow', '').toLowerCase() as 'up' | 'down' | 'left' | 'right'
        state.moveSelection(dir)
        return
      }
      if (e.code === 'Space') {
        e.preventDefault()
      }
    }

    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])
}
