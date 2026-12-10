<script lang="ts">
	import { toDateInput } from '$lib/leaderboard'

	type Props = {
		name?: string
		startsAt?: Date | null
		endsAt?: Date | null
		isPublic?: boolean
	}

	let { name = '', startsAt = null, endsAt = null, isPublic = true }: Props = $props()

	// endsAt is exclusive (midnight after the last day); the input shows the last day itself.
	const lastDay = $derived(endsAt ? toDateInput(new Date(endsAt.getTime() - 1)) : '')
</script>

<div class="fields">
	<label class="wide">
		<span>Name</span>
		<input name="name" required maxlength="60" value={name} />
	</label>
	<label>
		<span>First day</span>
		<input type="date" name="startsOn" required value={toDateInput(startsAt)} />
	</label>
	<label>
		<span>Last day (optional)</span>
		<input type="date" name="endsOn" value={lastDay} />
	</label>
	<label class="check wide">
		<input type="checkbox" name="isPublic" checked={isPublic} />
		Visible to players
	</label>
</div>

<style>
	.fields {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
		gap: 0.75rem 1rem;
	}

	label {
		display: grid;
		gap: 0.35rem;
	}

	.wide {
		grid-column: 1 / -1;
	}

	.check {
		display: flex;
		align-items: center;
		gap: 0.6rem;
	}
</style>
