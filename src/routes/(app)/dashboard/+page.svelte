<script lang="ts">
	import { resolve } from '$app/paths'
	import { gameAlerts } from '$lib/game-alerts.svelte'
	type StatRow = {
		org_id: string
		org_name: string
		org_slug: string
		games_played: number
		total_score: number
		questions_correct: number
		role: string
	}

	let { data } = $props()
	const stats = $derived(data.stats as unknown as StatRow[])
	const firstName = $derived((data.user.name ?? '').split(' ')[0] || 'friend')
	// Server data first so it shows at once, then the live list that refreshes every few seconds.
	const openGames = $derived(gameAlerts.loaded ? gameAlerts.games : data.openGames)
	const accents = ['var(--marquee)', 'var(--cyan)', 'var(--flame)', 'var(--lilac)']
</script>

<svelte:head>
	<title>Dashboard · Trivia Battle</title>
	<meta
		name="description"
		content="Your groups, games, and scores. Start another round whenever the crowd is ready."
	/>
</svelte:head>

<section class="page">
	<div class="pageHeader">
		<div class="layoutStack" style="gap: 0.5rem">
			<p class="eyebrow">Welcome back, {firstName}</p>
			<h1>Ready for<br />another round?</h1>
		</div>
		<a class="buttonPrimary bigButton" href={resolve('/orgs')}>New game</a>
	</div>

	{#if openGames.length > 0}
		<section aria-labelledby="live-h" class="layoutStack" style="gap: 1rem">
			<h2 id="live-h">Games happening now</h2>
			{#each openGames as game (game.gameId)}
				<article class="groupCard liveGame">
					<div class="layoutStack" style="gap: 0.25rem">
						<h3>{game.orgName}</h3>
						<span class="muted">
							{game.status === 'lobby' ? 'Waiting to start' : 'In progress'} · hosted by {game.hostName}
						</span>
					</div>
					<a
						class="buttonPrimary"
						href={resolve('/(app)/orgs/[orgSlug]/games/[gameId]', {
							orgSlug: game.orgSlug,
							gameId: game.gameId
						})}>{game.status === 'lobby' ? 'Join game' : 'Rejoin game'}</a
					>
				</article>
			{/each}
		</section>
	{/if}

	<section aria-labelledby="groups-h" class="layoutStack" style="gap: 1.25rem">
		<div class="sectionHead">
			<h2 id="groups-h">Your groups</h2>
			<a class="textLink" href={resolve('/orgs')}>+ Create a group</a>
		</div>

		<div class="groupGrid">
			{#each stats as stat, index (stat.org_id)}
				<article class="groupCard" style="--groupAccent: {accents[index % accents.length]}">
					<h3>{stat.org_name}</h3>
					<dl class="groupStats">
						<div>
							<dt>Games</dt>
							<dd>{stat.games_played}</dd>
						</div>
						<div>
							<dt>Score</dt>
							<dd>{stat.total_score}</dd>
						</div>
						<div>
							<dt>Correct</dt>
							<dd>{stat.questions_correct}</dd>
						</div>
					</dl>
					<div class="groupActions">
						{#if stat.role === 'owner' || stat.role === 'admin'}
							<a
								class="buttonPrimary"
								href={resolve('/(app)/orgs/[orgSlug]/games/new', { orgSlug: stat.org_slug })}
								>Set up a game</a
							>
						{/if}
						<a
							class="buttonGhost"
							href={resolve('/(app)/orgs/[orgSlug]', { orgSlug: stat.org_slug })}>Leaderboard</a
						>
					</div>
				</article>
			{/each}

			<a class="groupCard newGroup" href={resolve('/orgs')}>
				<span class="plus" aria-hidden="true">+</span>
				<strong>{stats.length === 0 ? 'Join or start a group' : 'Start a new group'}</strong>
				<span class="muted">
					{stats.length === 0
						? 'Your groups and stats show up here.'
						: 'For a team, a class, a church or your family'}
				</span>
			</a>
		</div>
	</section>
</section>

<style>
	.bigButton {
		min-height: 56px;
		padding: 1rem 1.9rem;
		font-size: 1.0625rem;
	}

	.liveGame {
		grid-template-columns: 1fr auto;
		align-items: center;
		border-color: var(--marquee);
	}

	.sectionHead {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 1rem;
	}

	.groupGrid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
		gap: 1rem;
	}

	.groupCard {
		background: var(--surface);
		border: 1px solid var(--line);
		border-radius: var(--radius);
		padding: 1.5rem;
		display: grid;
		gap: 1.25rem;
		align-content: start;
	}

	.groupCard h3 {
		display: flex;
		align-items: center;
		gap: 0.65rem;
		padding-bottom: 0.75rem;
		border-bottom: 1px solid var(--line);
	}

	.groupCard h3::before {
		content: '';
		width: 0.55rem;
		height: 0.55rem;
		flex-shrink: 0;
		background: var(--groupAccent, var(--marquee));
	}

	.groupStats {
		margin: 0;
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.75rem;
	}

	.groupStats dt {
		font-size: 0.75rem;
		font-weight: 700;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--muted);
	}

	.groupStats dd {
		margin: 0.25rem 0 0;
		font-family: var(--fontDisplay);
		font-weight: 900;
		font-size: 2.5rem;
		line-height: 1;
	}

	.groupActions {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.6rem;
	}

	.groupActions .buttonPrimary {
		font-size: 0.875rem;
	}

	.newGroup {
		border: 2px dashed var(--lineStrong);
		background: transparent;
		min-height: 220px;
		place-content: center;
		justify-items: center;
		text-align: center;
		gap: 0.5rem;
		color: var(--textSoft);
	}

	.newGroup:hover {
		border-color: var(--marquee);
		color: var(--text);
	}

	.plus {
		font-family: var(--fontDisplay);
		font-weight: 900;
		font-size: 3rem;
		line-height: 1;
		color: var(--accentText);
	}
</style>
