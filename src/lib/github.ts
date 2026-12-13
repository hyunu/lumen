import {
  persistGithub,
  parseVault,
  restoreGithub,
  VAULT_FILENAME,
  type GithubAuth,
  type GithubUser,
  type VaultPayload,
} from './vault'

const GIST_DESC = 'Lumen 마인드맵'
const API = 'https://api.github.com'

let auth: GithubAuth | null = null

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

async function gistContent(token: string, gist: Gist): Promise<string | null> {
  const file = gist.files[VAULT_FILENAME] ?? Object.values(gist.files)[0]
  if (!file) return null
  if (file.content && !file.truncated) return file.content
  if (!file.raw_url) return file.content ?? null
  const res = await fetch(file.raw_url, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github.raw' },
  })
  if (!res.ok) throw new Error('Gist 내용을 읽지 못했습니다')
  return res.text()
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
    const res = await request(trimmed, '/gists', {
      method: 'POST',
      body: JSON.stringify({
        description: GIST_DESC,
        public: false,
        files: { [VAULT_FILENAME]: { content: serialize(payload) } },
      }),
    })
    gist = (await res.json()) as Gist
  }
  const user = await fetchGithubUser(trimmed)
  auth = { token: trimmed, gistId: gist.id, htmlUrl: gist.html_url, user }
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
  const raw = await gistContent(auth.token, gist)
  if (!raw?.trim()) return null
  return parseVault(raw)
}

export async function pushGithub(payload: VaultPayload): Promise<void> {
  if (!auth) return
  await request(auth.token, `/gists/${auth.gistId}`, {
    method: 'PATCH',
    body: JSON.stringify({
      description: GIST_DESC,
      files: { [VAULT_FILENAME]: { content: serialize(payload) } },
    }),
  })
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
  await persistGithub(null)
}

export function gistUrl(): string | null {
  return auth?.htmlUrl ?? null
}

export function githubUser(): GithubUser | null {
  return auth?.user ?? null
}
