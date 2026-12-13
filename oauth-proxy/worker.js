const ALLOWED_ORIGINS = new Set(['http://localhost:5173', 'https://hyunu.github.io'])
const ALLOWED_PATHS = new Set(['/login/device/code', '/login/oauth/access_token'])

export default {
  async fetch(request) {
    const origin = request.headers.get('Origin') || ''
    const allowOrigin = ALLOWED_ORIGINS.has(origin) || origin.startsWith('https://hyunu.github.io') ? origin : ''
    const cors = {
      'Access-Control-Allow-Origin': allowOrigin || 'http://localhost:5173',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Accept',
      Vary: 'Origin',
    }
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
    if (!allowOrigin) return new Response('origin not allowed', { status: 403, headers: cors })
    if (request.method !== 'POST') return new Response('method not allowed', { status: 405, headers: cors })

    const path = new URL(request.url).pathname
    if (!ALLOWED_PATHS.has(path)) return new Response('path not allowed', { status: 403, headers: cors })

    const upstream = await fetch(`https://github.com${path}`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': request.headers.get('Content-Type') || 'application/x-www-form-urlencoded',
        'User-Agent': 'Lumen-Mindmap',
      },
      body: await request.text(),
    })
    return new Response(await upstream.text(), {
      status: upstream.status,
      headers: {
        ...cors,
        'Content-Type': upstream.headers.get('Content-Type') || 'application/json',
        'Cache-Control': 'no-store',
      },
    })
  },
}
