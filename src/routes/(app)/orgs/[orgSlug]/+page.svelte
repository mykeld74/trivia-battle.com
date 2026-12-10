<script lang="ts">
	type LeaderboardRow = {
		user_id: string
		display_name: string
		games_played: number
		total_score: number
		questions_correct: number
	}

	let { data } = $props()

	function accuracy(row: LeaderboardRow): string {
		const games = Number(row.games_played) || 0
		const correct = Number(row.questions_correct) || 0
		if (games === 0 || correct === 0) return '0%'
		return `${Math.round((correct / (games * 10)) * 100)}%`
	}
</script>

<section class="page">
	<div class="pageHeader">
		<h1>{data.org.name}</h1>
		<div class="layoutRow">
			<a class="buttonGhost" href={`/orgs/${data.org.slug}/members`}>Manage members</a>
			<a class="buttonPrimary" href={`/orgs/${data.org.slug}/games/new`}>Create game</a>
		</div>
	</div>

	<section class="card layoutStack">
		<h2>Leaderboard</h2>
		{#if data.leaderboard.length === 0}
			<p class="muted">No scores yet. Play a game to populate the leaderboard.</p>
		{:else}
			<table>
				<thead>
					<tr>
						<th>Rank</th>
						<th>Name</th>
						<th>Games</th>
						<th>Total score</th>
						<th>Correct</th>
						<th>Accuracy</th>
					</tr>
				</thead>
				<tbody>
					{#each data.leaderboard as row, index (row.user_id)}
						<tr class:me={row.user_id === data.currentUserId}>
							<td>{index + 1}</td>
							<td>{row.display_name}</td>
							<td>{row.games_played}</td>
							<td>{row.total_score}</td>
							<td>{row.questions_correct}</td>
							<td>{accuracy(row as LeaderboardRow)}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		{/if}
	</section>

	<section class="card layoutStack">
		<h2>Recent games</h2>
		{#if data.recentGames.length === 0}
			<p class="muted">No games yet.</p>
		{:else}
			<ul class="layoutStack">
				{#each data.recentGames as game (game.id)}
					<li class="layoutRow">
						<span>{game.created_at}</span>
						<span class="status">{game.category ?? 'Any'}</span>
						<span class="muted">{game.player_count} players</span>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</section>

<style>
	.me {
		font-weight: 700;
		background: var(--primarySoftColor);
	}
</style>
