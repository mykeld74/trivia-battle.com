/**
 * Trivia Battle game server: a Cloudflare Worker that routes /parties/main/<gameId> WebSocket
 * connections to one TriviaGame Durable Object per game.
 */
import { routePartykitRequest } from 'partyserver'
import type { GameEnv } from './app-api'

export { TriviaGame } from './server'

export default {
	async fetch(request: Request, env: GameEnv): Promise<Response> {
		const url = new URL(request.url)
		// On the live game server, plain http:// (and ws://) requests go to https:// (wss://).
		if (env.HTTPS_ONLY === 'true' && url.protocol === 'http:') {
			url.protocol = 'https:'
			const status = request.method === 'GET' || request.method === 'HEAD' ? 301 : 308
			return new Response(null, { status, headers: { location: url.href } })
		}
		if (url.pathname === '/health') return new Response('ok')
		return (
			(await routePartykitRequest(request, env as unknown as Cloudflare.Env)) ??
			new Response('Not found', { status: 404 })
		)
	}
} satisfies ExportedHandler<GameEnv>
