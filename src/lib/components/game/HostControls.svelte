<script lang="ts">
	import type { ClientEvent } from '$lib/partykit-events'

	type Props = {
		paused: boolean
		send: (event: ClientEvent) => void
	}

	let { paused, send }: Props = $props()

	function stop() {
		if (confirm('End the game now? Scores so far are final. A game with no scores yet restarts.')) {
			send({ type: 'host:stop' })
		}
	}

	function restart() {
		if (confirm("Restart from the lobby with new questions? This game's scores are erased.")) {
			send({ type: 'host:restart' })
		}
	}
</script>

<div class="hostControls" role="group" aria-label="Host controls">
	<button
		class={paused ? 'buttonPrimary' : 'buttonGhost'}
		type="button"
		onclick={() => send({ type: paused ? 'host:resume' : 'host:pause' })}
	>
		{paused ? 'Resume' : 'Pause'}
	</button>
	<button class="buttonGhost" type="button" onclick={stop}>Stop</button>
	<button class="buttonGhost" type="button" onclick={restart}>Restart</button>
</div>

<style>
	.hostControls {
		display: grid;
		grid-auto-flow: column;
		justify-content: end;
		gap: 0.5rem;
	}
</style>
