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
		if (url.pathname === '/health') return new Response('ok')
		return (
			(await routePartykitRequest(request, env as unknown as Cloudflare.Env)) ??
			new Response('Not found', { status: 404 })
		)
	}
} satisfies ExportedHandler<GameEnv>
