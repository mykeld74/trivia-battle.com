<script lang="ts">
	import { enhance } from '$app/forms'
	import { formatDate } from '$lib/leaderboard'

	type Props = {
		currentSeason: { name: string; startsAt: Date; gameCount: number } | null
		error?: string
	}

	let { currentSeason, error }: Props = $props()
	let isSubmitting = $state(false)
</script>

<section class="card layoutStack reset">
	<div>
		<p class="eyebrow eyebrowAccent">Reset scores</p>
		<h2>Start a new season</h2>
	</div>
	<p class="muted">
		{#if currentSeason}
			<strong>{currentSeason.name}</strong> has run since {formatDate(currentSeason.startsAt)}
			({currentSeason.gameCount} games). Starting a new season ends it now and puts everyone back at zero.
		{:else}
			No season is running. Starting one puts everyone at zero from now on.
		{/if}
		Past games are kept, and earlier seasons stay viewable.
	</p>

	<form
		method="POST"
		action="?/startSeason"
		class="layoutStack"
		use:enhance={() => {
			isSubmitting = true
			return async ({ update }) => {
				await update()
				isSubmitting = false
			}
		}}
	>
		<label>
			<span>Season name</span>
			<input name="name" required maxlength="60" placeholder="e.g. Winter 2027" />
		</label>
		<label class="check">
			<input type="checkbox" name="isPublic" checked />
			Show this season's leaderboard to players
		</label>
		{#if error}<p class="status buttonDanger" role="alert">{error}</p>{/if}
		<div>
			<button class="buttonDanger" type="submit" disabled={isSubmitting}>
				{isSubmitting ? 'Starting…' : 'Reset and start season'}
			</button>
		</div>
	</form>
</section>

<style>
	label {
		display: grid;
		gap: 0.35rem;
	}

	.check {
		display: flex;
		align-items: center;
		gap: 0.6rem;
	}
</style>
