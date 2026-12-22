<script lang="ts">
	import QRCode from 'qrcode'
	import type { RoomPlayerSummary } from '$lib/partykit-events'

	let {
		orgName,
		joinUrl,
		players,
		speedScoring = false
	}: {
		orgName: string
		joinUrl: string
		players: RoomPlayerSummary[]
		speedScoring?: boolean
	} = $props()

	let qrSvg = $state('')

	$effect(() => {
		void QRCode.toString(joinUrl, {
			type: 'svg',
			margin: 1,
			color: { dark: '#0f0e13', light: '#f5efe3' }
		})
			.then((svg) => (qrSvg = svg))
			.catch(() => (qrSvg = ''))
	})

	const here = $derived(players.filter((player) => player.connected))
</script>

<section class="lobby">
	<div class="join">
		<p class="eyebrow">{orgName}</p>
		<h1 class="display">Join the game</h1>
		{#if qrSvg}
			<div class="qr" role="img" aria-label="QR code to join the game">
				<!-- eslint-disable-next-line svelte/no-at-html-tags -->
				{@html qrSvg}
			</div>
		{/if}
		<p class="hint">Scan with your phone, then sign in.</p>
		{#if speedScoring}
			<p class="hint">Speed scoring is on: faster answers score more.</p>
		{/if}
	</div>

	<div class="roster">
		<h2>
			<span class="count">{here.length}</span>
			{here.length === 1 ? 'player' : 'players'} here
		</h2>
		<ul>
			{#each here as player (player.userId)}
				<li>{player.displayName}</li>
			{:else}
				<li class="empty">Waiting for players…</li>
			{/each}
		</ul>
	</div>
</section>

<style>
	.lobby {
		display: grid;
		grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
		gap: clamp(2rem, 5vw, 6rem);
		align-items: center;
		min-height: 80dvh;
	}

	.join {
		display: grid;
		justify-items: center;
		gap: 1.25rem;
		text-align: center;
	}

	.eyebrow {
		margin: 0;
		font-size: clamp(1rem, 2vw, 1.75rem);
		color: var(--muted);
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}

	h1 {
		font-size: clamp(3rem, 7vw, 7rem);
		margin: 0;
	}

	.qr {
		width: min(32vw, 52dvh);
		border-radius: var(--radius);
		overflow: hidden;
		line-height: 0;
	}

	.qr :global(svg) {
		width: 100%;
		height: auto;
	}

	.hint {
		margin: 0;
		font-size: clamp(1rem, 2vw, 1.75rem);
		color: var(--textSoft);
	}

	h2 {
		margin: 0 0 1.5rem;
		font-size: clamp(2rem, 4vw, 4rem);
	}

	.count {
		color: var(--accentText);
	}

	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 16rem), 1fr));
		gap: 0.75rem;
	}

	li {
		padding: 0.6rem 1rem;
		background: var(--surfaceRaised);
		border: 1px solid var(--line);
		border-radius: var(--radius);
		font-size: clamp(1.1rem, 2vw, 2rem);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	li.empty {
		grid-column: 1 / -1;
		color: var(--muted);
		background: none;
		border-style: dashed;
	}

	@media (max-width: 800px) {
		.lobby {
			grid-template-columns: 1fr;
		}

		.qr {
			width: min(70vw, 40dvh);
		}
	}
</style>
