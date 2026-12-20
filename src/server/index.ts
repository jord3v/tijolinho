import { app, type Env } from './app'

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url)
    if (url.pathname.startsWith('/api/')) {
      return app.fetch(request, env, ctx)
    }
    const asset = await env.ASSETS.fetch(request)
    if (asset.status !== 404) return asset
    // Asset inexistente é 404 de verdade; só rotas da SPA caem no index.html.
    if (url.pathname.startsWith('/assets/')) return asset
    const accept = request.headers.get('Accept') ?? ''
    if (!accept.includes('text/html')) return asset
    return env.ASSETS.fetch(new Request(new URL('/', url), request))
  }
}
