<script lang="ts">
	import { DIFFICULTIES } from '$lib/game-setup'

	type Props = { selected: string[]; label?: string }

	let { selected = $bindable(), label = 'Difficulty' }: Props = $props()

	function toggle(value: string) {
		if (selected.includes(value)) {
			// Keep at least one difficulty on; all three means any.
			if (selected.length > 1) selected = selected.filter((item) => item !== value)
		} else {
			selected = [...selected, value]
		}
	}
</script>

<div class="segments" role="group" aria-label={label}>
	{#each DIFFICULTIES as option (option.value)}
		{@const isOn = selected.includes(option.value)}
		<button
			type="button"
			class="segment {option.value}"
			class:on={isOn}
			aria-pressed={isOn}
			title={isOn && selected.length === 1 ? 'At least one difficulty stays on' : undefined}
			onclick={() => toggle(option.value)}
		>
			<span class="name">{option.label}</span>
			<span class="points">{option.points}</span>
		</button>
	{/each}
</div>

<style>
	.segments {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		min-width: 17rem;
		border: 1px solid var(--lineStrong);
		border-radius: var(--radiusSmall);
		overflow: hidden;
	}

	.segment {
		gap: 0.4rem;
		min-height: 44px;
		padding: 0.4rem 0.6rem;
		border: 0;
		border-left: 1px solid var(--lineStrong);
		border-radius: 0;
		color: var(--muted);
		font-weight: 700;
		white-space: nowrap;
	}

	.segment:first-child {
		border-left: 0;
	}

	.segment:hover:not(.on) {
		background: var(--surfaceHover);
		color: var(--text);
	}

	.points {
		min-width: 1.6rem;
		padding: 0.05rem 0.3rem;
		border-radius: 999px;
		background: color-mix(in srgb, currentColor 18%, transparent);
		font-size: 0.7rem;
		font-weight: 800;
	}

	.segment.on {
		color: var(--onAccent);
	}

	.segment.easy.on {
		background: var(--success);
	}

	.segment.medium.on {
		background: var(--marquee);
	}

	.segment.hard.on {
		background: var(--flame);
	}

	/* Phones: let the three buttons shrink, with the points under each name. */
	@container (max-width: 22rem) {
		.segments {
			min-width: 0;
		}

		.segment {
			flex-direction: column;
			gap: 0.15rem;
			padding-inline: 0.25rem;
		}
	}
</style>
