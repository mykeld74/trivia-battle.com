<script lang="ts">
	import { accuracyLabel, type LeaderboardRow } from '$lib/leaderboard'

	type Props = {
		rows: LeaderboardRow[]
		currentUserId?: string
		emptyText?: string
	}

	let { rows, currentUserId, emptyText = 'No finished games in this period yet.' }: Props = $props()

	// Players tied on points share a rank (1, 2, 2, 4).
	const ranks = $derived(
		rows.map((row, index) => {
			let first = index
			while (first > 0 && rows[first - 1].totalScore === row.totalScore) first -= 1
			return first + 1
		})
	)
</script>

{#if rows.length === 0}
	<p class="muted">{emptyText}</p>
{:else}
	<div class="tableWrap">
		<table>
			<thead>
				<tr>
					<th scope="col">Rank</th>
					<th scope="col">Player</th>
					<th scope="col" class="num">Points</th>
					<th scope="col" class="num">Games</th>
					<th scope="col" class="num">Avg / game</th>
					<th scope="col" class="num">Accuracy</th>
				</tr>
			</thead>
			<tbody>
				{#each rows as row, index (row.userId)}
					<tr class:me={row.userId === currentUserId} class:podium={ranks[index] <= 3}>
						<td>{ranks[index]}</td>
						<td class="name">
							{row.displayName}
							{#if row.userId === currentUserId}<span class="you">You</span>{/if}
						</td>
						<td class="num points">{row.totalScore.toLocaleString()}</td>
						<td class="num">{row.gamesPlayed}</td>
						<td class="num">{Math.round(row.totalScore / Math.max(row.gamesPlayed, 1))}</td>
						<td class="num">{accuracyLabel(row)}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{/if}

<style>
	.tableWrap {
		overflow-x: auto;
	}

	.num {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}

	.name {
		font-weight: 700;
	}

	.points {
		font-weight: 800;
	}

	.podium td:first-child {
		color: var(--accentText);
	}

	.me td {
		background: color-mix(in srgb, var(--marquee) 10%, transparent);
	}

	.you {
		margin-left: 0.5rem;
		padding: 0.1rem 0.4rem;
		border-radius: var(--radiusSmall);
		background: var(--marquee);
		color: var(--onAccent);
		font-size: 0.65rem;
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}
</style>
