<script lang="ts">
	type Row = { userId: string; displayName: string; score: number; extra?: string }

	let {
		title,
		subtitle = '',
		rows,
		footer = ''
	}: { title: string; subtitle?: string; rows: Row[]; footer?: string } = $props()

	// A TV only has room for so many rows.
	const shown = $derived(rows.slice(0, 10))
</script>

<section class="standings">
	<h1 class="display">{title}</h1>
	{#if subtitle}<p class="subtitle">{subtitle}</p>{/if}

	<ol>
		{#each shown as row, index (row.userId)}
			<li class:leader={index === 0}>
				<span class="place">{index + 1}</span>
				<span class="name">{row.displayName}</span>
				{#if row.extra}<span class="extra">{row.extra}</span>{/if}
				<span class="score">{row.score}</span>
			</li>
		{/each}
	</ol>

	{#if footer}<p class="footer">{footer}</p>{/if}
</section>

<style>
	.standings {
		display: grid;
		gap: 1.25rem;
		justify-items: center;
	}

	h1 {
		margin: 0;
		font-size: clamp(3rem, 7vw, 7rem);
	}

	.subtitle,
	.footer {
		margin: 0;
		font-size: clamp(1.1rem, 2.2vw, 2.25rem);
		color: var(--textSoft);
	}

	ol {
		list-style: none;
		margin: 0;
		padding: 0;
		width: min(100%, 70rem);
		display: grid;
		gap: 0.6rem;
	}

	li {
		display: grid;
		grid-template-columns: 2.5em 1fr auto auto;
		align-items: center;
		gap: 1.25rem;
		padding: 0.6rem 1.5rem;
		background: var(--surfaceRaised);
		border: 1px solid var(--line);
		border-radius: var(--radius);
		font-size: clamp(1.25rem, 2.8vw, 3rem);
	}

	li.leader {
		border-color: var(--marquee);
		background: color-mix(in oklch, var(--marquee) 16%, var(--surfaceRaised));
	}

	.place {
		font-family: var(--fontDisplay);
		font-weight: 900;
		color: var(--accentText);
	}

	.name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.extra {
		color: var(--successText);
		font-size: 0.7em;
	}

	.score {
		font-family: var(--fontDisplay);
		font-weight: 900;
		font-variant-numeric: tabular-nums;
	}
</style>
