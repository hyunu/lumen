const CLIENT_ID = import.meta.env.VITE_GITHUB_CLIENT_ID?.trim()

function oauthBase(): string {
  if (import.meta.env.DEV) return '/oauth-github'
  return (import.meta.env.VITE_OAUTH_PROXY as string | undefined)?.replace(/\/$/, '') ?? ''
}

export function canOAuthLogin(): boolean {
  return Boolean(CLIENT_ID && oauthBase())
}

export type DeviceSession = {
  deviceCode: string
  userCode: string
  verificationUri: string
  interval: number
  expiresAt: number
}

type DeviceCodeResponse = {
  device_code: string
  user_code: string
  verification_uri: string
  verification_uri_complete?: string
  expires_in: number
  interval?: number
}

type TokenResponse = {
  access_token?: string
  error?: string
  error_description?: string
  interval?: number
}

async function postOAuth(path: string, body: Record<string, string>): Promise<TokenResponse & DeviceCodeResponse> {
  const base = oauthBase()
  if (!CLIENT_ID || !base) throw new Error('GitHub 로그인이 아직 설정되지 않았습니다')
  const res = await fetch(`${base}${path}`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ client_id: CLIENT_ID, ...body }).toString(),
  })
  const text = await res.text()
  let data: TokenResponse & DeviceCodeResponse
  try {
    data = JSON.parse(text) as TokenResponse & DeviceCodeResponse
  } catch {
    throw new Error('GitHub 로그인 서버에 연결하지 못했습니다')
  }
  if (!res.ok && !data.error) throw new Error(data.error_description || 'GitHub 로그인에 실패했습니다')
  return data
}

export async function startDeviceLogin(): Promise<DeviceSession> {
  const data = await postOAuth('/login/device/code', { scope: 'gist' })
  if (!data.device_code || !data.user_code) {
    throw new Error(data.error_description || '로그인 코드를 받지 못했습니다')
  }
  return {
    deviceCode: data.device_code,
    userCode: data.user_code,
    verificationUri:
      data.verification_uri_complete || data.verification_uri || 'https://github.com/login/device',
    interval: Math.max(data.interval ?? 5, 5),
    expiresAt: Date.now() + (data.expires_in || 900) * 1000,
  }
}

export async function waitForDeviceLogin(session: DeviceSession, signal?: AbortSignal): Promise<string> {
  let interval = session.interval * 1000
  while (Date.now() < session.expiresAt) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
    await sleep(interval, signal)
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
    const data = await postOAuth('/login/oauth/access_token', {
      device_code: session.deviceCode,
      grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
    })
    if (data.access_token) return data.access_token
    if (data.error === 'authorization_pending') continue
    if (data.error === 'slow_down') {
      interval += 5000
      continue
    }
    if (data.error === 'expired_token') throw new Error('로그인 코드가 만료되었습니다. 다시 시도해 주세요')
    if (data.error === 'access_denied') throw new Error('GitHub 로그인이 취소되었습니다')
    throw new Error(data.error_description || data.error || 'GitHub 로그인에 실패했습니다')
  }
  throw new Error('로그인 시간이 지났습니다. 다시 시도해 주세요')
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(resolve, ms)
    signal?.addEventListener(
      'abort',
      () => {
        window.clearTimeout(timer)
        reject(new DOMException('Aborted', 'AbortError'))
      },
      { once: true },
    )
  })
}
