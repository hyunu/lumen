import {
  connectGithub,
  currentGithub,
  disconnectGithubAuth,
  gistUrl,
  githubUser,
  pullGithub,
  pushGithub,
  restoreGithubAuth,
} from './github'
import { startDeviceLogin, waitForDeviceLogin, type DeviceSession } from './githubOAuth'
import {
  cacheInlineAttachments,
  canPickFile,
  createVaultFile,
  currentHandle,
  downloadVault,
  ensurePermission,
  hydrateProjectsFromCache,
  latestUpdate,
  openVaultFile,
  parseVault,
  persistHandle,
  readVault,
  restoreHandle,
  writeVault,
  type VaultPayload,
} from './vault'
import { seedProjects } from './seed'
import { useStore } from '../store'
import { useVault } from '../vaultStore'

let ready = false
let started = false
let timer: number | null = null
let writing = false
let queued = false

function payloadFromStore(): VaultPayload {
  const s = useStore.getState()
  return {
    kind: 'lumen-mindmap',
    version: 1,
    savedAt: Date.now(),
    projects: s.projects,
    activeProjectId: s.activeProjectId,
    theme: s.theme,
    fontId: s.fontId,
    sidebarCollapsed: s.sidebarCollapsed,
  }
}

function applyPayload(data: VaultPayload) {
  const active = data.projects.find((p) => p.id === data.activeProjectId) ?? data.projects[0]
  // 파일/Gist에서 읽은 인라인 dataUrl(구버전 포함)을 로컬 캐시에 백필한다.
  cacheInlineAttachments(data.projects)
  useStore.setState({
    projects: data.projects,
    activeProjectId: active.id,
    selectedId: active.rootId,
    editingId: null,
    theme: data.theme,
    fontId: data.fontId,
    sidebarCollapsed: data.sidebarCollapsed,
    past: [],
    future: [],
    fitNonce: useStore.getState().fitNonce + 1,
  })
}

function hasRemote(): boolean {
  return Boolean(currentHandle() || currentGithub())
}

function displayName(): string | null {
  return currentGithub() ? 'GitHub Gist' : (currentHandle()?.name ?? null)
}

function refreshStatus(phase: 'saved' | 'saving' | 'error' | 'local' | 'connecting', extra?: { error?: string | null; lastSavedAt?: number | null }) {
  const user = githubUser()
  useVault.getState().set({
    phase: hasRemote() ? phase : 'local',
    fileName: displayName(),
    githubUrl: gistUrl(),
    githubLogin: user?.login ?? null,
    githubAvatar: user?.avatarUrl ?? null,
    error: extra?.error ?? null,
    lastSavedAt: extra?.lastSavedAt ?? useVault.getState().lastSavedAt,
  })
}

async function persistAll(): Promise<void> {
  if (!ready || !hasRemote()) return
  if (writing) {
    queued = true
    return
  }
  writing = true
  refreshStatus('saving')
  try {
    const payload = payloadFromStore()
    const file = currentHandle()
    if (file) await writeVault(file, payload)
    if (currentGithub()) await pushGithub(payload)
    refreshStatus('saved', { lastSavedAt: payload.savedAt })
  } catch (err) {
    refreshStatus('error', { error: err instanceof Error ? err.message : '저장에 실패했습니다' })
  } finally {
    writing = false
    if (queued) {
      queued = false
      void persistAll()
    }
  }
}

export function scheduleVaultSave(): void {
  if (!ready || !hasRemote()) return
  if (timer) window.clearTimeout(timer)
  timer = window.setTimeout(() => {
    timer = null
    void persistAll()
  }, 700)
}

export async function flushVault(): Promise<void> {
  if (timer) {
    window.clearTimeout(timer)
    timer = null
  }
  await persistAll()
}

export async function connectNewVault(): Promise<void> {
  useVault.getState().set({ phase: 'connecting', error: null })
  try {
    await createVaultFile()
    ready = true
    await persistAll()
  } catch (err) {
    if (isAbort(err)) {
      refreshStatus(hasRemote() ? 'saved' : 'local')
      return
    }
    refreshStatus(hasRemote() ? 'error' : 'local', {
      error: err instanceof Error ? err.message : '파일을 만들지 못했습니다',
    })
  }
}

export async function connectExistingVault(): Promise<void> {
  useVault.getState().set({ phase: 'connecting', error: null })
  try {
    const file = await openVaultFile()
    const granted = await ensurePermission(file)
    if (!granted) {
      useVault.getState().set({ phase: 'needs-permission', fileName: file.name, error: '파일 접근을 허용해 주세요' })
      return
    }
    const data = await readVault(file)
    ready = false
    if (data) applyPayload(data)
    ready = true
    await persistAll()
  } catch (err) {
    if (isAbort(err)) {
      refreshStatus(hasRemote() ? 'saved' : 'local')
      return
    }
    refreshStatus('error', { error: err instanceof Error ? err.message : '파일을 열지 못했습니다' })
  }
}

export async function connectGithubVault(token: string): Promise<void> {
  useVault.getState().set({ phase: 'connecting', error: null })
  try {
    const payload = payloadFromStore()
    await connectGithub(token, payload)
    const remote = await pullGithub()
    ready = false
    if (remote) applyPayload(remote)
    ready = true
    await persistAll()
  } catch (err) {
    refreshStatus(hasRemote() ? 'error' : 'local', {
      error: err instanceof Error ? err.message : 'GitHub에 연결하지 못했습니다',
    })
  }
}

export async function beginGithubLogin(): Promise<DeviceSession> {
  useVault.getState().set({ phase: 'connecting', error: null })
  try {
    return await startDeviceLogin()
  } catch (err) {
    refreshStatus(hasRemote() ? 'error' : 'local', {
      error: err instanceof Error ? err.message : 'GitHub 로그인을 시작하지 못했습니다',
    })
    throw err
  }
}

export async function completeGithubLogin(session: DeviceSession, signal?: AbortSignal): Promise<void> {
  try {
    const token = await waitForDeviceLogin(session, signal)
    await connectGithubVault(token)
  } catch (err) {
    if (isAbort(err)) {
      refreshStatus(hasRemote() ? 'saved' : 'local')
      return
    }
    refreshStatus(hasRemote() ? 'error' : 'local', {
      error: err instanceof Error ? err.message : 'GitHub에 로그인하지 못했습니다',
    })
    throw err
  }
}

export function isAbort(err: unknown): boolean {
  return err instanceof DOMException && err.name === 'AbortError'
}

export async function importVaultText(raw: string): Promise<void> {
  const data = parseVault(raw)
  ready = false
  applyPayload(data)
  ready = true
  if (hasRemote()) await persistAll()
  refreshStatus(hasRemote() ? 'saved' : 'local', { lastSavedAt: data.savedAt })
}

export function exportVaultDownload(): void {
  downloadVault(payloadFromStore())
}

export async function requestVaultPermission(): Promise<void> {
  const file = currentHandle()
  if (!file) return
  const ok = await ensurePermission(file)
  if (!ok) {
    useVault.getState().set({ phase: 'needs-permission', error: '파일 접근을 허용해 주세요' })
    return
  }
  started = false
  await bootVault()
}

export async function disconnectVault(): Promise<void> {
  if (timer) window.clearTimeout(timer)
  await persistHandle(null)
  refreshStatus(hasRemote() ? 'saved' : 'local')
}

export async function disconnectGithubVault(): Promise<void> {
  if (timer) window.clearTimeout(timer)
  await disconnectGithubAuth()
  const seeded = seedProjects()
  useStore.setState({
    projects: seeded,
    activeProjectId: seeded[0].id,
    selectedId: seeded[0].rootId,
    editingId: null,
    overlay: 'none',
    past: [],
    future: [],
    fitNonce: useStore.getState().fitNonce + 1,
  })
  refreshStatus(hasRemote() ? 'saved' : 'local')
}

async function hydrateLocalAttachments(): Promise<void> {
  const current = useStore.getState().projects
  const hydrated = await hydrateProjectsFromCache(current).catch(() => current)
  if (hydrated !== useStore.getState().projects) {
    useStore.setState({ projects: hydrated })
  }
}

export async function bootVault(): Promise<void> {
  if (started) return
  started = true
  useVault.getState().set({ pickerAvailable: canPickFile() })
  // localStorage 에는 첨부 메타데이터만 있으므로 IndexedDB 캐시에서 본문을 복원한다.
  await hydrateLocalAttachments()
  const file = await restoreHandle()
  const github = await restoreGithubAuth()

  if (!file && !github) {
    ready = true
    refreshStatus('local')
    useVault.getState().set({ booted: true })
    return
  }

  if (file) {
    const query = await file.queryPermission({ mode: 'readwrite' })
    if (query !== 'granted' && !github) {
      ready = true
      const user = githubUser()
      useVault.getState().set({
        phase: 'needs-permission',
        fileName: file.name,
        githubUrl: gistUrl(),
        githubLogin: user?.login ?? null,
        githubAvatar: user?.avatarUrl ?? null,
        booted: true,
      })
      return
    }
  }

  try {
    let best: VaultPayload | null = null
    const localStamp = latestUpdate(useStore.getState().projects)
    if (file) {
      const granted = await file.queryPermission({ mode: 'readwrite' })
      if (granted === 'granted') {
        const data = await readVault(file)
        if (data) best = data
      }
    }
    if (github) {
      const remote = await pullGithub()
      if (remote && (!best || remote.savedAt >= best.savedAt)) best = remote
    }
    if (best && best.savedAt >= localStamp) {
      ready = false
      applyPayload(best)
      ready = true
      const handle = currentHandle()
      if (handle) await writeVault(handle, best)
      if (currentGithub()) await pushGithub(best)
      refreshStatus('saved', { lastSavedAt: best.savedAt })
    } else {
      ready = true
      await persistAll()
    }
  } catch (err) {
    ready = true
    refreshStatus('error', {
      error: err instanceof Error ? err.message : '저장소를 읽지 못했습니다',
    })
  } finally {
    useVault.getState().set({ booted: true })
  }
}
