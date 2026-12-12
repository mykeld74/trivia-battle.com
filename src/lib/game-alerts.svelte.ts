import type { OpenGame } from './open-games'

const POLL_MS = 15_000

/**
 * Keeps the signed-in app aware of games in the person's groups. Polling also tells the site this
 * person is around, which is what lets a host invite them.
 */
class GameAlerts {
	games = $state<OpenGame[]>([])
	loaded = $state(false)
	/** Invitations answered or dismissed on this device, so the prompt doesn't come back. */
	private dismissed = $state<string[]>([])
	private timer: ReturnType<typeof setInterval> | undefined

	invites = $derived(
		this.games.filter((game) => game.invitedBy && !this.dismissed.includes(game.gameId))
	)

	async refresh() {
		if (document.visibilityState !== 'visible') return
		try {
			const response = await fetch('/api/me/games', { headers: { accept: 'application/json' } })
			if (!response.ok) return
			this.games = ((await response.json()) as { games: OpenGame[] }).games
			this.loaded = true
		} catch {
			// Offline or mid-deploy: try again on the next tick.
		}
	}

	start() {
		void this.refresh()
		this.timer = setInterval(() => void this.refresh(), POLL_MS)
		document.addEventListener('visibilitychange', this.onVisible)
		return () => {
			clearInterval(this.timer)
			document.removeEventListener('visibilitychange', this.onVisible)
		}
	}

	private onVisible = () => void this.refresh()

	/** Tells the server the answer; accepting is completed by opening the game. */
	async respond(gameId: string, accept: boolean) {
		this.dismissed = [...this.dismissed, gameId]
		await fetch(`/api/me/games/${gameId}/respond`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ accept })
		}).catch(() => undefined)
	}
}

export const gameAlerts = new GameAlerts()
