<script lang="ts">
	type StatRow = {
		org_id: string
		org_name: string
		games_played: number
		total_score: number
		questions_correct: number
	}

	let { data } = $props()
	const stats = $derived(data.stats as unknown as StatRow[])
</script>

<section class="page">
	<div class="pageHeader">
		<h1>Dashboard</h1>
		<p class="muted">Welcome, {data.user.name ?? data.user.email}</p>
	</div>

	{#if stats.length === 0}
		<div class="card">
			<p>No stats yet. Join an organization and complete a game.</p>
		</div>
	{:else}
		<div class="layoutGridCards">
			{#each stats as stat (stat.org_id)}
				<section class="card layoutStack">
					<h2>{stat.org_name}</h2>
					<p><strong>Games played:</strong> {stat.games_played}</p>
					<p><strong>Total score:</strong> {stat.total_score}</p>
					<p><strong>Correct answers:</strong> {stat.questions_correct}</p>
				</section>
			{/each}
		</div>
	{/if}
</section>
