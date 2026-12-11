<script lang="ts">
	import { resolve } from '$app/paths'
	import LeaderboardTable from '$lib/components/LeaderboardTable.svelte'
	import PeriodTabs from '$lib/components/PeriodTabs.svelte'
	import { formatDate } from '$lib/leaderboard'

	let { data } = $props()

	const orgSlug = $derived(data.org.slug)
	const hrefFor = (key: string) =>
		`${resolve('/(app)/orgs/[orgSlug]', { orgSlug })}?period=${encodeURIComponent(key)}`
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

	<section class="card layoutStack">
		<div class="boardHead">
			<div>
				<h2 class="display boardTitle">{data.period.label}</h2>
				<p class="muted">
					{data.period.rangeLabel} · {data.gameCount}
					{data.gameCount === 1 ? 'game' : 'games'}
				</p>
			</div>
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

	.boardTitle {
		font-size: clamp(1.75rem, 3.5vw, 2.5rem);
	}
</style>
