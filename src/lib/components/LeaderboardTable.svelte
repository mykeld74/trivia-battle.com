<script lang="ts">
	import { accuracyLabel, sharedRanks, type LeaderboardRow } from '$lib/leaderboard'

	type Props = {
		rows: LeaderboardRow[]
		currentUserId?: string
		emptyText?: string
	}

	let { rows, currentUserId, emptyText = 'No finished games in this period yet.' }: Props = $props()

	const ranks = $derived(sharedRanks(rows.map((row) => row.totalScore)))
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
					<tr
						class="place{Math.min(ranks[index], 4)}"
						class:me={row.userId === currentUserId}
						style:--order={Math.min(index, 10)}
					>
						<td class="rank">{ranks[index]}</td>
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
	/* The same board as the shared picture: each player on a card, the leader in gold. */
	.tableWrap {
		overflow-x: auto;
	}

	table {
		border-collapse: separate;
		border-spacing: 0 0.5rem;
	}

	th {
		padding-block: 0.25rem;
		border: 0;
	}

	td {
		--edge: transparent;
		padding-block: 0.6rem;
		background: var(--surfaceRaised);
		border: 2px solid var(--edge);
		border-width: 2px 0;
		white-space: nowrap;
	}

	td:first-child {
		border-left-width: 2px;
		border-radius: var(--radius) 0 0 var(--radius);
	}

	td:last-child {
		border-right-width: 2px;
		border-radius: 0 var(--radius) var(--radius) 0;
	}

	.rank,
	.points {
		font-family: var(--fontDisplay);
		font-weight: 900;
		font-size: clamp(1.5rem, 3vw, 2rem);
		line-height: 1;
	}

	.rank {
		width: 4rem;
		padding-left: 1rem;
		color: var(--muted);
	}

	.num {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}

	.num:last-child {
		padding-right: 1rem;
	}

	.name {
		font-weight: 700;
		font-size: 1.0625rem;
		white-space: normal;
		min-width: 9rem;
		overflow-wrap: anywhere;
	}

	/* Second and third get a coloured edge, mixed with the text colour to read on either theme. */
	.place2 {
		--place: var(--cyan);
	}

	.place3 {
		--place: var(--flame);
	}

	:is(.place2, .place3) .rank {
		color: color-mix(in oklab, var(--place) 65%, var(--text));
		box-shadow: inset 6px 0 0 var(--place);
	}

	.me td {
		--edge: var(--marquee);
		background: color-mix(in oklab, var(--marquee) 10%, var(--surfaceRaised));
	}

	.place1 td {
		background: var(--marquee);
		color: var(--onAccent);
	}

	.place1 .rank {
		color: var(--onAccent);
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

	.place1 .you {
		background: var(--onAccent);
		color: var(--marquee);
	}

	@media (prefers-reduced-motion: no-preference) {
		tbody tr {
			animation: rowIn 320ms ease-out both;
			animation-delay: calc(var(--order) * 60ms);
		}
	}

	@keyframes rowIn {
		from {
			opacity: 0;
			/* sideways and leftwards, so the scrolling wrapper never gains a scrollbar */
			transform: translateX(-0.75rem);
		}
	}
</style>
