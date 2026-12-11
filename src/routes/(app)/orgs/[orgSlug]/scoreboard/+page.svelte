<script lang="ts">
	import { resolve } from '$app/paths'
	import LeaderboardTable from '$lib/components/LeaderboardTable.svelte'
	import PeriodTabs from '$lib/components/PeriodTabs.svelte'
	import NewSeasonForm from '$lib/components/scoreboard/NewSeasonForm.svelte'
	import SeasonRow from '$lib/components/scoreboard/SeasonRow.svelte'
	import StartSeasonPanel from '$lib/components/scoreboard/StartSeasonPanel.svelte'

	let { data, form } = $props()

	const orgSlug = $derived(data.org.slug)
	const hrefFor = (key: string) =>
		`${resolve('/(app)/orgs/[orgSlug]/scoreboard', { orgSlug })}?period=${encodeURIComponent(key)}`
	const errorFor = (action: string, id?: string) =>
		form && 'error' in form && form.action === action && (!id || form.id === id)
			? (form.error as string)
			: undefined
</script>

<svelte:head>
	<title>Scoreboard · {data.org.name} · Trivia Battle</title>
	<meta
		name="description"
		content="Look up points for any stretch of time, and manage seasons for {data.org.name}."
	/>
</svelte:head>

<section class="page">
	<header class="pageHeader">
		<div>
			<p class="eyebrow eyebrowAccent">{data.org.name}</p>
			<h1 class="display title">Scoreboard</h1>
		</div>
		<a class="buttonGhost" href={resolve('/(app)/orgs/[orgSlug]', { orgSlug })}>Back to group</a>
		<p>Reset the leaderboard, manage seasons and look up points for any stretch of time.</p>
	</header>

	{#if form && 'success' in form && form.success}
		<p class="status statusSuccess" role="status">{form.success}</p>
	{/if}
	{#if errorFor('deleteSeason')}
		<p class="status buttonDanger" role="alert">{errorFor('deleteSeason')}</p>
	{/if}

	<div class="columns">
		<section class="card layoutStack explorer">
			<div>
				<p class="eyebrow">Points explorer</p>
				<h2 class="display boardTitle">{data.period.label}</h2>
				<p class="muted">
					{data.period.rangeLabel} · {data.gameCount}
					{data.gameCount === 1 ? 'game' : 'games'}
				</p>
			</div>
			<PeriodTabs
				seasons={data.seasonPeriods}
				presets={data.presetPeriods}
				activeKey={data.period.key}
				{hrefFor}
			/>
			<form method="GET" class="range">
				<label
					><span>From</span><input type="date" name="from" value={data.customRange.from} /></label
				>
				<label><span>To</span><input type="date" name="to" value={data.customRange.to} /></label>
				<button type="submit">Show range</button>
			</form>
			<LeaderboardTable rows={data.leaderboard} currentUserId={data.currentUserId} />
		</section>

		<div class="layoutStack side">
			<StartSeasonPanel currentSeason={data.currentSeason} error={errorFor('startSeason')} />

			<section class="card layoutStack">
				<h2>Seasons</h2>
				{#if data.seasons.length === 0}
					<p class="muted">No seasons yet. Until you start one, players see all-time scores.</p>
				{:else}
					<ul class="seasons">
						{#each data.seasons as season (season.id)}
							<SeasonRow
								{season}
								isCurrent={data.currentSeason?.id === season.id}
								viewHref={hrefFor(`season-${season.id}`)}
								error={errorFor('updateSeason', season.id)}
							/>
						{/each}
					</ul>
				{/if}
				<NewSeasonForm error={errorFor('createSeason')} />
			</section>
		</div>
	</div>
</section>

<style>
	.title {
		font-size: clamp(2.5rem, 6vw, 4.5rem);
	}

	.boardTitle {
		font-size: clamp(1.75rem, 3.5vw, 2.5rem);
	}

	.columns {
		display: grid;
		grid-template-columns: minmax(0, 1.6fr) minmax(320px, 1fr);
		gap: 1.5rem;
		align-items: start;
	}

	@media (max-width: 960px) {
		.columns {
			grid-template-columns: 1fr;
		}
	}

	.range {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		gap: 0.75rem;
	}

	.range label {
		display: grid;
		gap: 0.35rem;
	}

	.seasons {
		list-style: none;
		margin: 0;
		padding: 0;
	}
</style>
