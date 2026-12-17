import { normalizeFont, normalizeTheme, type FontId, type ThemeId } from './appearance'
import { collectAttachments, normalizeProjects } from './nodeDetail'
import type { MapNode, NodeAttachment, Project } from '../types'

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
const DB_VERSION = 2
const STORE = 'handles'
const ATTACHMENT_STORE = 'attachments'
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
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE)
      if (!req.result.objectStoreNames.contains(ATTACHMENT_STORE)) {
        req.result.createObjectStore(ATTACHMENT_STORE)
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function idbPut(key: string, value: unknown, store = STORE): Promise<void> {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite')
    tx.objectStore(store).put(value, key)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}

async function idbGet<T>(key: string, store = STORE): Promise<T | null> {
  const db = await openDb()
  const value = await new Promise<T | null>((resolve, reject) => {
    const tx = db.transaction(store, 'readonly')
    const req = tx.objectStore(store).get(key)
    req.onsuccess = () => resolve((req.result as T | undefined) ?? null)
    req.onerror = () => reject(req.error)
  })
  db.close()
  return value
}

async function idbDel(key: string, store = STORE): Promise<void> {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite')
    tx.objectStore(store).delete(key)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}

/** 첨부 파일 본문(data URL)을 IndexedDB 로컬 캐시에 저장한다. */
export async function cacheAttachment(id: string, dataUrl: string): Promise<void> {
  await idbPut(id, dataUrl, ATTACHMENT_STORE)
}

export async function getCachedAttachment(id: string): Promise<string | null> {
  return idbGet<string>(id, ATTACHMENT_STORE)
}

export async function deleteCachedAttachment(id: string): Promise<void> {
  await idbDel(id, ATTACHMENT_STORE)
}

/** 메모리에만 있는 구버전 인라인 dataUrl을 캐시에 백필한다. (fire-and-forget) */
export function cacheInlineAttachments(projects: Project[]): void {
  for (const att of collectAttachments(projects)) {
    if (att.dataUrl) void cacheAttachment(att.id, att.dataUrl).catch(() => undefined)
  }
}

/** 캐시에 있는 첨부 본문을 프로젝트 메타데이터에 채워 넣는다. 변경이 없으면 같은 참조를 반환한다. */
export function withAttachmentData(projects: Project[], cached: Map<string, string>): Project[] {
  let projectsChanged = false
  const nextProjects = projects.map((project) => {
    let nodesChanged = false
    const nextNodes: Record<string, MapNode> = {}
    for (const [id, node] of Object.entries(project.nodes ?? {})) {
      if (!node.attachments?.length) {
        nextNodes[id] = node
        continue
      }
      let attachmentsChanged = false
      const nextAttachments = node.attachments.map((att: NodeAttachment) => {
        if (att.dataUrl) return att
        const dataUrl = cached.get(att.id)
        if (!dataUrl) return att
        attachmentsChanged = true
        return { ...att, dataUrl }
      })
      if (attachmentsChanged) {
        nextNodes[id] = { ...node, attachments: nextAttachments }
        nodesChanged = true
      } else {
        nextNodes[id] = node
      }
    }
    if (!nodesChanged) return project
    projectsChanged = true
    return { ...project, nodes: nextNodes }
  })
  return projectsChanged ? nextProjects : projects
}

/**
 * 로컬 상태( localStorage에는 메타데이터만 있음 )에 IndexedDB 캐시의 첨부 본문을 채운다.
 * 인라인 dataUrl(구버전)은 캐시로 백필한다.
 */
export async function hydrateProjectsFromCache(projects: Project[]): Promise<Project[]> {
  const attachments = collectAttachments(projects)
  if (!attachments.length) return projects
  const cached = new Map<string, string>()
  let hadInlineData = false
  await Promise.all(
    attachments.map(async (att) => {
      if (att.dataUrl) {
        hadInlineData = true
        cached.set(att.id, att.dataUrl)
        await cacheAttachment(att.id, att.dataUrl).catch(() => undefined)
        return
      }
      const hit = await getCachedAttachment(att.id).catch(() => null)
      if (hit) cached.set(att.id, hit)
    }),
  )
  const next = withAttachmentData(projects, cached)
  // 구버전 localStorage(인라인 dataUrl 포함)를 축소 저장본으로 덮어쓰도록 참조를 갱신한다.
  if (next === projects && hadInlineData) return [...projects]
  return next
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
    projects: normalizeProjects(data.projects),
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
