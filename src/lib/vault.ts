import { normalizeFont, normalizeTheme, type FontId, type ThemeId } from './appearance'
import type { Project } from '../types'

export const VAULT_KIND = 'lumen-mindmap'
export const VAULT_FILENAME = 'lumen-mindmap.json'

export type VaultPayload = {
  kind: typeof VAULT_KIND
  version: 1
  savedAt: number
  projects: Project[]
  activeProjectId: string
  theme: ThemeId
  fontId: FontId
  sidebarCollapsed: boolean
}

const DB_NAME = 'lumen-vault'
const STORE = 'handles'
const HANDLE_KEY = 'file'
const GITHUB_KEY = 'github'

export type GithubUser = {
  login: string
  name: string | null
  avatarUrl: string
}

export type GithubAuth = {
  token: string
  gistId: string
  htmlUrl: string
  user?: GithubUser
}

type PickerWindow = Window & {
  showSaveFilePicker?: (options: {
    suggestedName?: string
    types?: { description: string; accept: Record<string, string[]> }[]
    startIn?: string
  }) => Promise<FileSystemFileHandle>
  showOpenFilePicker?: (options: {
    multiple?: boolean
    types?: { description: string; accept: Record<string, string[]> }[]
  }) => Promise<FileSystemFileHandle[]>
}

const pickerTypes = [
  {
    description: 'Lumen 마인드맵',
    accept: { 'application/json': ['.json'] },
  },
]

let handle: FileSystemFileHandle | null = null

export function canPickFile(): boolean {
  const w = window as PickerWindow
  return typeof w.showSaveFilePicker === 'function' && typeof w.showOpenFilePicker === 'function'
}

export function currentHandle(): FileSystemFileHandle | null {
  return handle
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function idbPut(key: string, value: unknown): Promise<void> {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put(value, key)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openDb()
  const value = await new Promise<T | null>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly')
    const req = tx.objectStore(STORE).get(key)
    req.onsuccess = () => resolve((req.result as T | undefined) ?? null)
    req.onerror = () => reject(req.error)
  })
  db.close()
  return value
}

async function idbDel(key: string): Promise<void> {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).delete(key)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}

export async function persistHandle(next: FileSystemFileHandle | null): Promise<void> {
  handle = next
  if (next) await idbPut(HANDLE_KEY, next)
  else await idbDel(HANDLE_KEY)
}

export async function persistGithub(next: GithubAuth | null): Promise<void> {
  if (next) await idbPut(GITHUB_KEY, next)
  else await idbDel(GITHUB_KEY)
}

export async function restoreGithub(): Promise<GithubAuth | null> {
  return idbGet<GithubAuth>(GITHUB_KEY)
}

export async function restoreHandle(): Promise<FileSystemFileHandle | null> {
  const stored = await idbGet<FileSystemFileHandle>(HANDLE_KEY)
  handle = stored
  return stored
}

export async function ensurePermission(file: FileSystemFileHandle, mode: FileSystemPermissionMode = 'readwrite'): Promise<boolean> {
  const current = await file.queryPermission({ mode })
  if (current === 'granted') return true
  const next = await file.requestPermission({ mode })
  return next === 'granted'
}

export async function createVaultFile(): Promise<FileSystemFileHandle> {
  const w = window as PickerWindow
  if (!w.showSaveFilePicker) throw new Error('이 브라우저에서는 폴더에 직접 저장할 수 없습니다')
  const next = await w.showSaveFilePicker({
    suggestedName: VAULT_FILENAME,
    types: pickerTypes,
    startIn: 'documents',
  })
  await persistHandle(next)
  return next
}

export async function openVaultFile(): Promise<FileSystemFileHandle> {
  const w = window as PickerWindow
  if (!w.showOpenFilePicker) throw new Error('이 브라우저에서는 파일을 직접 열 수 없습니다')
  const [next] = await w.showOpenFilePicker({ multiple: false, types: pickerTypes })
  await persistHandle(next)
  return next
}

export function parseVault(raw: string): VaultPayload {
  const data = JSON.parse(raw) as Partial<VaultPayload>
  if (data.kind !== VAULT_KIND || data.version !== 1 || !Array.isArray(data.projects) || !data.activeProjectId) {
    throw new Error('Lumen 마인드맵 파일이 아닙니다')
  }
  if (data.projects.length === 0) throw new Error('프로젝트 데이터가 비어 있습니다')
  return {
    kind: VAULT_KIND,
    version: 1,
    savedAt: typeof data.savedAt === 'number' ? data.savedAt : 0,
    projects: data.projects,
    activeProjectId: data.activeProjectId,
    theme: normalizeTheme(data.theme),
    fontId: normalizeFont(data.fontId),
    sidebarCollapsed: Boolean(data.sidebarCollapsed),
  }
}

export async function readVault(file: FileSystemFileHandle): Promise<VaultPayload | null> {
  const ok = await ensurePermission(file, 'readwrite')
  if (!ok) throw new Error('파일 권한이 필요합니다')
  const blob = await file.getFile()
  const text = (await blob.text()).trim()
  if (!text) return null
  return parseVault(text)
}

export async function writeVault(file: FileSystemFileHandle, payload: VaultPayload): Promise<void> {
  const ok = await ensurePermission(file, 'readwrite')
  if (!ok) throw new Error('파일 권한이 필요합니다')
  const writable = await file.createWritable()
  await writable.write(`${JSON.stringify(payload, null, 2)}\n`)
  await writable.close()
}

export function downloadVault(payload: VaultPayload): void {
  const blob = new Blob([`${JSON.stringify(payload, null, 2)}\n`], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = VAULT_FILENAME
  a.click()
  URL.revokeObjectURL(url)
}

export function latestUpdate(projects: Project[]): number {
  return projects.reduce((max, p) => Math.max(max, p.updatedAt, p.createdAt), 0)
}
