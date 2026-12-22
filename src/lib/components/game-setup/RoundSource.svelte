<script lang="ts">
	import type { PrebuiltOption, RoundDraft } from '$lib/game-setup'

	type Props = {
		round: RoundDraft
		categories: string[]
		prebuilt: PrebuiltOption[]
		/** Pre-built rounds already chosen somewhere in this game. */
		taken: string[]
		prebuiltFits: boolean
		label: string
	}

	let { round, categories, prebuilt, taken, prebuiltFits, label }: Props = $props()

	// One list for both kinds: a category name, or "preset:<id>" for a pre-built round.
	const PREFIX = 'preset:'
	const value = $derived(
		round.presetId && prebuilt.length > 0 ? PREFIX + round.presetId : round.category
	)
	const groups = $derived(Object.entries(Object.groupBy(prebuilt, (option) => option.category)))

	function choose(next: string) {
		const preset = prebuilt.find((option) => PREFIX + option.id === next)
		round.presetId = preset?.id
		round.category = preset?.category ?? next
	}
</script>

<select {value} onchange={(event) => choose(event.currentTarget.value)} aria-label={label}>
	<optgroup label="Random questions">
		<option value="">Any category</option>
		{#each categories as category (category)}
			<option value={category}>{category}</option>
		{/each}
	</optgroup>
	{#each groups as [category, options] (category)}
		<optgroup label={`Pre-built: ${category}`}>
			{#each options ?? [] as option (option.id)}
				<option
					value={PREFIX + option.id}
					disabled={option.played ||
						!prebuiltFits ||
						(taken.includes(option.id) && round.presetId !== option.id)}
				>
					{category} #{option.number}{option.played ? ' (played)' : ''}
				</option>
			{/each}
		</optgroup>
	{/each}
</select>

<style>
	select {
		min-height: 44px;
		padding-block: 0.5rem;
	}
</style>
