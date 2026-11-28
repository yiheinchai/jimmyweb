// Minimal Cloudflare Worker CORS relay for ChatJimmy (Taalas HC1)
// Deploy in 10s: cd worker && npx wrangler deploy

const UPSTREAM = 'https://chatjimmy.ai';
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    if (url.pathname !== '/api/chat' && url.pathname !== '/api/health') {
      return new Response('JimmyWeb CORS relay: POST /api/chat or GET /api/health', {
        status: 200,
        headers: { ...CORS_HEADERS, 'Content-Type': 'text/plain' },
      });
    }

    const upstream = await fetch(`${UPSTREAM}${url.pathname}`, {
      method: request.method,
      headers: {
        'Content-Type': request.headers.get('content-type') || 'application/json',
        'User-Agent': 'jimmyweb-worker/1.0',
      },
      body: request.method === 'POST' ? request.body : undefined,
    });

    const headers = new Headers(upstream.headers);
    for (const [k, v] of Object.entries(CORS_HEADERS)) headers.set(k, v);
    return new Response(upstream.body, { status: upstream.status, headers });
  },
};
