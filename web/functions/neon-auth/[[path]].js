// Cloudflare Pages Function: /neon-auth/* → Neon Auth, so its session cookie belongs to this site (Safari blocks third-party cookies)
export async function onRequest({ request, env, params }) {
  if (!env.NEON_AUTH_URL) return new Response('NEON_AUTH_URL is not set', { status: 500 });

  const path = Array.isArray(params.path) ? params.path.join('/') : (params.path ?? '');
  const target = new URL(`${env.NEON_AUTH_URL.replace(/\/+$/, '')}/${path}`);
  target.search = new URL(request.url).search;

  const headers = new Headers(request.headers);
  headers.delete('host');
  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
  const upstream = await fetch(target, {
    method: request.method,
    headers,
    body: hasBody ? await request.arrayBuffer() : undefined,
    redirect: 'manual',
  });

  // Same response, with cookies rewritten to this domain and path
  const response = new Response(upstream.body, upstream);
  response.headers.delete('set-cookie');
  for (const cookie of upstream.headers.getSetCookie()) {
    response.headers.append('set-cookie', `${cookie.replace(/;\s*(Domain|Path)=[^;]*/gi, '')}; Path=/`);
  }
  return response;
}
