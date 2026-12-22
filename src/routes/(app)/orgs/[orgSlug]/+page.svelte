<script lang="ts">
	import { resolve } from '$app/paths'
	import ShareScoresButton from '$lib/components/share/ShareScoresButton.svelte'
	import LeaderboardTable from '$lib/components/LeaderboardTable.svelte'
	import PeriodTabs from '$lib/components/PeriodTabs.svelte'
	import { gameAlerts } from '$lib/game-alerts.svelte'
	import { leaderboardBoard } from '$lib/share-scores'
	import { formatDate } from '$lib/leaderboard'

	let { data } = $props()

	const orgSlug = $derived(data.org.slug)
	// Server data first so it shows at once, then the live list that refreshes every few seconds.
	const openGames = $derived(
		gameAlerts.loaded ? gameAlerts.games.filter((game) => game.orgSlug === orgSlug) : data.openGames
	)
	const hrefFor = (key: string) =>
		`${resolve('/(app)/orgs/[orgSlug]', { orgSlug })}?period=${encodeURIComponent(key)}`
	const scoreboard = $derived(
		leaderboardBoard({
			group: data.org.name,
			period: data.period,
			userId: data.currentUserId,
			rows: data.leaderboard
		})
	)
</script>

<svelte:head>
	<title>{data.org.name} · Trivia Battle</title>
	<meta
		name="description"
		content="Standings, recent games, and the next round for {data.org.name}."
	/>
</svelte:head>

<section class="page">
	<header class="pageHeader">
		<div>
			<p class="eyebrow eyebrowAccent">Group</p>
			<h1 class="display title">{data.org.name}</h1>
		</div>
		<div class="layoutRow">
			{#if data.canManage}
				<a class="buttonGhost" href={resolve('/(app)/orgs/[orgSlug]/scoreboard', { orgSlug })}
					>Scoreboard admin</a
				>
			{/if}
			<a class="buttonGhost" href={resolve('/(app)/orgs/[orgSlug]/members', { orgSlug })}>Members</a
			>
			{#if data.canManage}
				<a class="buttonPrimary" href={resolve('/(app)/orgs/[orgSlug]/games/new', { orgSlug })}
					>Set up a game</a
				>
			{/if}
		</div>
	</header>

	{#if openGames.length > 0}
		<section class="card layoutStack" aria-labelledby="live-h">
			<h2 id="live-h">Games happening now</h2>
			{#each openGames as game (game.gameId)}
				<div class="layoutRow">
					<span>
						{game.status === 'lobby' ? 'Waiting to start' : 'In progress'} · hosted by {game.hostName}
					</span>
					<a
						class="buttonPrimary"
						href={resolve('/(app)/orgs/[orgSlug]/games/[gameId]', {
							orgSlug,
							gameId: game.gameId
						})}>Join game</a
					>
				</div>
			{/each}
		</section>
	{/if}

	<section class="card layoutStack">
		<div class="boardHead">
			<div>
				<div class="bulbs" aria-hidden="true">
					<span></span><span></span><span></span><span></span><span></span><span></span><span
					></span>
				</div>
				<h2 class="display boardTitle">{data.period.label}</h2>
				<p class="muted">
					{data.period.rangeLabel} · {data.gameCount}
					{data.gameCount === 1 ? 'game' : 'games'}{data.speedGameCount
						? ` · ${data.speedGameCount} with speed scoring`
						: ''}
				</p>
			</div>
			{#key data.period.key}
				<ShareScoresButton {scoreboard} {orgSlug} />
			{/key}
		</div>
		<PeriodTabs
			seasons={data.seasonPeriods}
			presets={data.presetPeriods}
			activeKey={data.period.key}
			{hrefFor}
		/>
		<LeaderboardTable rows={data.leaderboard} currentUserId={data.currentUserId} />
	</section>

	<section class="card layoutStack">
		<h2>Recent games</h2>
		{#if data.recentGames.length === 0}
			<p class="muted">No games yet.</p>
		{:else}
			<ul class="layoutStack">
				{#each data.recentGames as game (game.id)}
					<li class="layoutRow">
						<span>{formatDate(game.created_at)}</span>
						<span class="status">{game.category ?? 'Any category'}</span>
						{#if game.speed_scoring}<span class="status">Speed scoring</span>{/if}
						<span class="muted">{game.player_count} players · {game.status}</span>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</section>

<style>
	.title {
		font-size: clamp(2.5rem, 6vw, 4.5rem);
	}

	.boardHead {
		display: grid;
		grid-template-columns: 1fr auto;
		align-items: start;
		gap: 1rem;
	}

	.boardHead .bulbs {
		margin-bottom: 0.9rem;
	}

	.boardTitle {
		font-size: clamp(1.75rem, 3.5vw, 2.5rem);
	}
</style>
