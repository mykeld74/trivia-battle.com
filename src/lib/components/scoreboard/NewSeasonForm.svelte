<script lang="ts">
	import { enhance } from '$app/forms'
	import SeasonFields from './SeasonFields.svelte'

	let { error }: { error?: string } = $props()
	let isOpen = $state(false)
</script>

<details bind:open={isOpen}>
	<summary>Add a season with set dates</summary>
	<p class="muted">
		Use this to name a past stretch (e.g. last summer) or schedule one ahead of time. Scores are
		counted from games finished between the dates.
	</p>
	<form
		method="POST"
		action="?/createSeason"
		class="layoutStack"
		use:enhance={() =>
			async ({ result, update }) => {
				await update()
				if (result.type === 'success') isOpen = false
			}}
	>
		<SeasonFields />
		{#if error}<p class="status buttonDanger" role="alert">{error}</p>{/if}
		<div><button class="buttonPrimary" type="submit">Add season</button></div>
	</form>
</details>

<style>
	details {
		display: grid;
		gap: 1rem;
	}

	summary {
		cursor: pointer;
		font-weight: 700;
		color: var(--accentText);
	}

	details[open] summary {
		margin-bottom: 0.75rem;
	}

	form {
		margin-top: 1rem;
	}
</style>
