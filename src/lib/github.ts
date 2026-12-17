import {
  cacheAttachment,
  getCachedAttachment,
  persistGithub,
  parseVault,
  restoreGithub,
  VAULT_FILENAME,
  withAttachmentData,
  type GithubAuth,
  type GithubUser,
  type VaultPayload,
} from './vault'
import { collectAttachments, stripAttachmentData } from './nodeDetail'
import type { NodeAttachment } from '../types'

const GIST_DESC = 'Lumen 마인드맵'
const API = 'https://api.github.com'
export const ATTACHMENT_FILE_PREFIX = 'att_'

let auth: GithubAuth | null = null
/** 현재 Gist 에 존재하는 파일 이름 집합. PATCH 시 추가/삭제 diff와 미아 파일 정리에 사용한다. */
let remoteFiles: Set<string> | null = null

export function attachmentFileName(id: string): string {
  return `${ATTACHMENT_FILE_PREFIX}${id}`
}

function setRemoteFiles(gist: Pick<Gist, 'files'>): void {
  remoteFiles = new Set(Object.keys(gist.files ?? {}))
}

export function currentGithub(): GithubAuth | null {
  return auth
}

async function request(token: string, path: string, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...init.headers,
    },
  })
  if (res.status === 401) throw new Error('GitHub 토큰이 유효하지 않습니다')
  if (res.status === 403) throw new Error('GitHub 요청이 거절되었습니다. gist 권한을 확인해 주세요')
  if (!res.ok) {
    const body = await res.text()
    throw new Error(body.slice(0, 180) || `GitHub 오류 ${res.status}`)
  }
  return res
}

type GistFile = { filename?: string; content?: string; truncated?: boolean; raw_url?: string }
type Gist = {
  id: string
  html_url: string
  description: string | null
  files: Record<string, GistFile>
}

function serialize(payload: VaultPayload): string {
  return `${JSON.stringify(payload, null, 2)}\n`
}

/** Gist 메타데이터 JSON 에는 첨부 본문(dataUrl)을 넣지 않는다. */
function metadataPayload(payload: VaultPayload): VaultPayload {
  const projects = stripAttachmentData(payload.projects)
  return projects === payload.projects ? payload : { ...payload, projects }
}

async function gistFileContent(token: string, file: GistFile): Promise<string | null> {
  if (file.content !== undefined && !file.truncated) return file.content
  if (!file.raw_url) return file.content ?? null
  const res = await fetch(file.raw_url, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github.raw' },
  })
  if (!res.ok) throw new Error('Gist 내용을 읽지 못했습니다')
  return res.text()
}

async function gistContent(token: string, gist: Gist): Promise<string | null> {
  const file = gist.files[VAULT_FILENAME] ?? Object.values(gist.files)[0]
  if (!file) return null
  return gistFileContent(token, file)
}

async function attachmentDataUrl(att: NodeAttachment): Promise<string | null> {
  if (att.dataUrl?.startsWith('data:')) return att.dataUrl
  const cached = await getCachedAttachment(att.id).catch(() => null)
  return cached?.startsWith('data:') ? cached : null
}

/**
 * 메타데이터 JSON + 변경된 첨부 파일 + 삭제할 파일을 하나의 PATCH 요청으로 만든다.
 * Gist 갱신은 한 커밋으로 처리되므로 첨부-메타데이터 사이에 미아 파일이 남지 않는다.
 * 또한 메타데이터가 참조하지 않는 기존 `att_*` 파일은 같은 요청에서 정리한다.
 */
async function buildPushFiles(
  payload: VaultPayload,
  existing: Set<string>,
): Promise<{ files: Record<string, { content: string } | null>; desiredFiles: Set<string> }> {
  const files: Record<string, { content: string } | null> = {
    [VAULT_FILENAME]: { content: serialize(metadataPayload(payload)) },
  }
  const desiredFiles = new Set<string>([VAULT_FILENAME])
  for (const att of collectAttachments(payload.projects)) {
    const fileName = attachmentFileName(att.id)
    desiredFiles.add(fileName)
    if (existing.has(fileName)) continue
    const dataUrl = await attachmentDataUrl(att)
    if (!dataUrl) throw new Error(`첨부 파일 내용을 찾을 수 없습니다: ${att.name}`)
    files[fileName] = { content: dataUrl }
  }
  for (const name of existing) {
    if (name.startsWith(ATTACHMENT_FILE_PREFIX) && !desiredFiles.has(name)) {
      files[name] = null
    }
  }
  return { files, desiredFiles }
}

/** Gist 에서 읽은 메타데이터에 첨부 본문을 채운다(캐시 우선, 없으면 Gist 파일 조회). */
async function hydratePayloadFromGist(token: string, gist: Gist, payload: VaultPayload): Promise<VaultPayload> {
  const attachments = collectAttachments(payload.projects)
  if (!attachments.length) return payload
  const cached = new Map<string, string>()
  await Promise.all(
    attachments.map(async (att) => {
      const dataUrl = await attachmentDataUrl(att)
      if (dataUrl) {
        cached.set(att.id, dataUrl)
        if (!att.dataUrl) await cacheAttachment(att.id, dataUrl).catch(() => undefined)
        return
      }
      const file = gist.files[attachmentFileName(att.id)]
      if (!file) return
      const content = (await gistFileContent(token, file))?.trim()
      if (!content?.startsWith('data:')) return
      cached.set(att.id, content)
      await cacheAttachment(att.id, content).catch(() => undefined)
    }),
  )
  const projects = withAttachmentData(payload.projects, cached)
  return projects === payload.projects ? payload : { ...payload, projects }
}

async function findLumenGist(token: string): Promise<Gist | null> {
  const res = await request(token, '/gists?per_page=100')
  const gists = (await res.json()) as Gist[]
  return gists.find((g) => g.files[VAULT_FILENAME] || g.description === GIST_DESC) ?? null
}

export async function connectGithub(token: string, payload: VaultPayload): Promise<GithubAuth> {
  const trimmed = token.trim()
  if (!trimmed) throw new Error('토큰을 입력해 주세요')
  let gist = await findLumenGist(trimmed)
  if (!gist) {
    // 최초 생성 시에도 메타데이터와 첨부 파일을 한 요청으로 함께 올린다.
    const { files } = await buildPushFiles(payload, new Set())
    const res = await request(trimmed, '/gists', {
      method: 'POST',
      body: JSON.stringify({
        description: GIST_DESC,
        public: false,
        files,
      }),
    })
    gist = (await res.json()) as Gist
  }
  const user = await fetchGithubUser(trimmed)
  auth = { token: trimmed, gistId: gist.id, htmlUrl: gist.html_url, user }
  setRemoteFiles(gist)
  await persistGithub(auth)
  return auth
}

export async function fetchGithubUser(token: string): Promise<GithubUser> {
  const res = await request(token, '/user')
  const body = (await res.json()) as { login?: string; name?: string | null; avatar_url?: string }
  if (!body.login) throw new Error('GitHub 사용자 정보를 읽지 못했습니다')
  return { login: body.login, name: body.name ?? null, avatarUrl: body.avatar_url ?? '' }
}

export async function pullGithub(): Promise<VaultPayload | null> {
  if (!auth) return null
  const res = await request(auth.token, `/gists/${auth.gistId}`)
  const gist = (await res.json()) as Gist
  setRemoteFiles(gist)
  const raw = await gistContent(auth.token, gist)
  if (!raw?.trim()) return null
  const payload = parseVault(raw)
  return hydratePayloadFromGist(auth.token, gist, payload)
}

export async function pushGithub(payload: VaultPayload): Promise<void> {
  if (!auth) return
  if (!remoteFiles) {
    const res = await request(auth.token, `/gists/${auth.gistId}`)
    setRemoteFiles((await res.json()) as Gist)
  }
  const existing = remoteFiles ?? new Set<string>()
  const { files, desiredFiles } = await buildPushFiles(payload, existing)
  const res = await request(auth.token, `/gists/${auth.gistId}`, {
    method: 'PATCH',
    body: JSON.stringify({ description: GIST_DESC, files }),
  })
  const updated = (await res.json().catch(() => null)) as Gist | null
  if (updated?.files) {
    setRemoteFiles(updated)
  } else {
    remoteFiles = desiredFiles
  }
}

export async function restoreGithubAuth(): Promise<GithubAuth | null> {
  auth = await restoreGithub()
  if (auth && !auth.user) {
    try {
      auth = { ...auth, user: await fetchGithubUser(auth.token) }
      await persistGithub(auth)
    } catch {
      /* token still usable without profile */
    }
  }
  return auth
}

export async function disconnectGithubAuth(): Promise<void> {
  auth = null
  remoteFiles = null
  await persistGithub(null)
}

export function gistUrl(): string | null {
  return auth?.htmlUrl ?? null
}

export function githubUser(): GithubUser | null {
  return auth?.user ?? null
}
