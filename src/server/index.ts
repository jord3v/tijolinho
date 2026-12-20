import { app, type Env } from './app'

// Headers de segurança também no HTML/assets (antes só a API tinha).
// A CSP permite só o que a interface realmente usa: scripts e estilos
// da própria origem (estilo inline do Vue) e imagens data: (cédulas
// e favicon). Nenhuma imagem externa: a landing de divulgação vive
// fora do sistema, em landing/index.html no repositório.
const HTML_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'"
].join('; ')

function withSecurityHeaders(response: Response, request: Request): Response {
  const headers = new Headers(response.headers)
  headers.set('Content-Security-Policy', HTML_CSP)
  headers.set('X-Content-Type-Options', 'nosniff')
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  headers.set('X-Frame-Options', 'DENY')
  if (new URL(request.url).protocol === 'https:') {
    headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  })
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url)
    if (url.pathname.startsWith('/api/')) {
      return app.fetch(request, env, ctx)
    }
    const asset = await env.ASSETS.fetch(request)
    if (asset.status !== 404) return withSecurityHeaders(asset, request)
    // Asset inexistente é 404 de verdade; só rotas da SPA caem no index.html.
    if (url.pathname.startsWith('/assets/')) return withSecurityHeaders(asset, request)
    const accept = request.headers.get('Accept') ?? ''
    if (!accept.includes('text/html')) return withSecurityHeaders(asset, request)
    const index = await env.ASSETS.fetch(new Request(new URL('/', url), request))
    return withSecurityHeaders(index, request)
  }
}
