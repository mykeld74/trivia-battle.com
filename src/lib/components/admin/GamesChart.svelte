<script lang="ts">
	type Day = { day: string; games: number }
	let { days }: { days: Day[] } = $props()

	const peak = $derived(Math.max(1, ...days.map((day) => day.games)))
	const total = $derived(days.reduce((sum, day) => sum + day.games, 0))
	const label = (day: string) =>
		new Date(`${day}T00:00:00Z`).toLocaleDateString('en', {
			month: 'short',
			day: 'numeric',
			timeZone: 'UTC'
		})
</script>

<figure class="card layoutStack">
	<figcaption>
		<h2>Games finished, last 30 days</h2>
		<p class="muted">{total} in total · busiest day {peak === 1 && total === 0 ? 0 : peak}</p>
	</figcaption>
	<ol class="bars" aria-label="Games finished per day">
		{#each days as day (day.day)}
			<li
				style="--height: {(day.games / peak) * 100}%"
				title="{label(day.day)}: {day.games} game{day.games === 1 ? '' : 's'}"
			>
				<span class="visuallyHidden">{label(day.day)}: {day.games}</span>
			</li>
		{/each}
	</ol>
	<p class="axis muted"><span>{label(days[0]?.day ?? '')}</span><span>Today</span></p>
</figure>

<style>
	figure {
		margin: 0;
	}
	.bars {
		list-style: none;
		margin: 0;
		padding: 0;
		height: 140px;
		display: grid;
		grid-auto-flow: column;
		grid-auto-columns: 1fr;
		align-items: end;
		gap: 3px;
		border-bottom: 1px solid var(--line);
	}
	li {
		height: max(var(--height), 2px);
		background: var(--marquee);
		border-radius: 3px 3px 0 0;
	}
	.axis {
		display: grid;
		grid-template-columns: 1fr auto;
		font-size: 0.8rem;
	}
	.visuallyHidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
</style>
