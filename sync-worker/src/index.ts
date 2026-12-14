interface KVNamespaceLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
}

interface Env {
  LINGUAL_SYNC_KV: KVNamespaceLike;
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, PUT, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

async function hashBearerToken(authHeader: string | null): Promise<string | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;

  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(token),
  );
  const hex = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `lingual:${hex}`;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    if (url.pathname !== '/sync') {
      return new Response('Not Found', { status: 404, headers: CORS_HEADERS });
    }

    const key = await hashBearerToken(request.headers.get('Authorization'));
    if (!key) {
      return Response.json(
        { error: 'Missing Authorization: Bearer <token>' },
        { status: 401, headers: CORS_HEADERS },
      );
    }

    if (request.method === 'GET') {
      const stored = await env.LINGUAL_SYNC_KV.get(key);
      if (!stored) {
        return Response.json({ error: 'Not found' }, { status: 404, headers: CORS_HEADERS });
      }
      return new Response(stored, {
        status: 200,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      });
    }

    if (request.method === 'PUT') {
      const body = await request.text();
      if (!body || body.length > 2_000_000) {
        return Response.json(
          { error: 'Invalid payload size' },
          { status: 400, headers: CORS_HEADERS },
        );
      }
      await env.LINGUAL_SYNC_KV.put(key, body);
      return Response.json({ ok: true }, { status: 200, headers: CORS_HEADERS });
    }

    return new Response('Method Not Allowed', { status: 405, headers: CORS_HEADERS });
  },
};
