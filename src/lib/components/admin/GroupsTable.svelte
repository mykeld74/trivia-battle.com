<script lang="ts">
	import { timeAgo } from '$lib/admin'
	import { planLabel } from '$lib/game-setup'
	import { formatDate } from '$lib/leaderboard'
	import type { AdminGroupRow } from '$lib/server/admin-stats'

	let { groups }: { groups: AdminGroupRow[] } = $props()
</script>

{#if groups.length === 0}
	<p class="muted">No groups yet.</p>
{:else}
	<div class="tableWrap">
		<table>
			<thead>
				<tr>
					<th scope="col">Group</th>
					<th scope="col">Owner</th>
					<th scope="col" class="num">Members</th>
					<th scope="col" class="num">30 days</th>
					<th scope="col" class="num">Games</th>
					<th scope="col">Last game</th>
					<th scope="col">Created</th>
					<th scope="col">Owner's plan</th>
				</tr>
			</thead>
			<tbody>
				{#each groups as group (group.id)}
					<tr>
						<td class="group">
							<strong>{group.name}</strong>
							<span class="muted">/{group.slug}</span>
						</td>
						<td>{group.owner ?? '—'}</td>
						<td class="num">{group.members}</td>
						<td class="num">{group.games30d}</td>
						<td class="num">{group.games}</td>
						<td class="date">{timeAgo(group.lastGameAt)}</td>
						<td class="date">{formatDate(group.createdAt)}</td>
						<td>{planLabel(group.plan)}</td>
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
	table {
		font-size: 0.9rem;
	}
	th,
	td {
		padding-inline: 0.4rem;
	}
	/* Long names and slugs wrap instead of pushing the last column off the edge. */
	.group {
		min-width: 10rem;
		overflow-wrap: anywhere;
	}
	.group > * {
		display: block;
	}
	.group .muted {
		font-family: var(--fontBody);
		font-size: 0.8rem;
		font-weight: 400;
	}
	.date {
		white-space: nowrap;
	}
	.num {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
</style>
