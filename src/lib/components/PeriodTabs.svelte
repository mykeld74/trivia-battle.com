<script lang="ts">
	import type { PeriodSummary } from '$lib/leaderboard'

	type Props = {
		seasons: PeriodSummary[]
		presets: PeriodSummary[]
		activeKey: string
		hrefFor: (key: string) => string
	}

	let { seasons, presets, activeKey, hrefFor }: Props = $props()
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- hrefFor returns links the page already resolved -->
<nav class="periodTabs" aria-label="Leaderboard period">
	{#if seasons.length > 0}
		<div class="group">
			<span class="eyebrow">Seasons</span>
			<div class="tabs">
				{#each seasons as period (period.key)}
					<a
						href={hrefFor(period.key)}
						class:active={period.key === activeKey}
						aria-current={period.key === activeKey ? 'page' : undefined}
					>
						{period.label}
						{#if period.isCurrent}<span class="live">Live</span>{/if}
						{#if period.isHidden}<span class="hidden">Hidden</span>{/if}
					</a>
				{/each}
			</div>
		</div>
	{/if}
	<div class="group">
		<span class="eyebrow">Time frame</span>
		<div class="tabs">
			{#each presets as period (period.key)}
				<a
					href={hrefFor(period.key)}
					class:active={period.key === activeKey}
					aria-current={period.key === activeKey ? 'page' : undefined}
				>
					{period.label}
				</a>
			{/each}
		</div>
	</div>
</nav>

<!-- eslint-enable svelte/no-navigation-without-resolve -->

<style>
	.periodTabs {
		display: flex;
		flex-wrap: wrap;
		gap: 1rem 2rem;
	}

	.group {
		display: grid;
		gap: 0.5rem;
	}

	.tabs {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}

	a {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		padding: 0.45rem 0.85rem;
		border: 1px solid var(--line);
		border-radius: var(--radiusSmall);
		color: var(--textSoft);
		font-weight: 700;
		text-decoration: none;
	}

	a:hover {
		border-color: var(--lineStrong);
		color: var(--text);
	}

	a.active {
		background: var(--marquee);
		border-color: var(--marquee);
		color: var(--onAccent);
	}

	.live,
	.hidden {
		font-size: 0.65rem;
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}

	.live {
		color: var(--successText);
	}

	a.active .live,
	a.active .hidden {
		color: inherit;
	}

	.hidden {
		color: var(--muted);
	}
</style>
