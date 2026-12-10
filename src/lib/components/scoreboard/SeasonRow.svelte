<script lang="ts">
	import { enhance } from '$app/forms'
	import { formatDate } from '$lib/leaderboard'
	import SeasonFields from './SeasonFields.svelte'

	type Season = {
		id: string
		name: string
		startsAt: Date
		endsAt: Date | null
		isPublic: boolean
		gameCount: number
	}

	type Props = { season: Season; isCurrent: boolean; viewHref: string; error?: string }

	let { season, isCurrent, viewHref, error }: Props = $props()
	let isEditing = $state(false)

	const lastDay = $derived(season.endsAt ? new Date(season.endsAt.getTime() - 1) : null)
</script>

<li class="season">
	<div class="summary">
		<div>
			<strong>{season.name}</strong>
			{#if isCurrent}<span class="status statusSuccess">Live</span>{/if}
			{#if !season.isPublic}<span class="status">Hidden</span>{/if}
			<p class="muted">
				{formatDate(season.startsAt)} – {lastDay ? formatDate(lastDay) : 'ongoing'} ·
				{season.gameCount} games
			</p>
		</div>
		<div class="layoutRow">
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- viewHref comes resolved from the page -->
			<a class="buttonGhost" href={viewHref}>View</a>
			<button type="button" onclick={() => (isEditing = !isEditing)}>
				{isEditing ? 'Close' : 'Edit'}
			</button>
		</div>
	</div>

	{#if isEditing || error}
		<form
			method="POST"
			action="?/updateSeason"
			class="layoutStack"
			use:enhance={() =>
				async ({ result, update }) => {
					await update({ reset: false })
					if (result.type === 'success') isEditing = false
				}}
		>
			<input type="hidden" name="id" value={season.id} />
			<SeasonFields
				name={season.name}
				startsAt={season.startsAt}
				endsAt={season.endsAt}
				isPublic={season.isPublic}
			/>
			{#if error}<p class="status buttonDanger" role="alert">{error}</p>{/if}
			<div class="layoutRow">
				<button class="buttonPrimary" type="submit">Save</button>
				<button
					class="buttonDanger"
					type="submit"
					formaction="?/deleteSeason"
					formnovalidate
					onclick={(event) => {
						if (!confirm(`Remove ${season.name}? Games and scores are kept.`))
							event.preventDefault()
					}}
				>
					Remove season
				</button>
			</div>
		</form>
	{/if}
</li>

<style>
	.season {
		display: grid;
		gap: 1rem;
		padding: 1rem 0;
		border-bottom: 1px solid var(--line);
	}

	.season:last-child {
		border-bottom: 0;
	}

	.summary {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: 0.75rem;
	}

	.summary strong {
		margin-right: 0.5rem;
	}
</style>
