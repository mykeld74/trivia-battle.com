<script lang="ts">
	import { timeAgo } from '$lib/admin'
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
					<th scope="col" class="num">Games (30 days)</th>
					<th scope="col" class="num">Games total</th>
					<th scope="col">Last game</th>
					<th scope="col">Created</th>
				</tr>
			</thead>
			<tbody>
				{#each groups as group (group.id)}
					<tr>
						<td><strong>{group.name}</strong> <span class="muted">/{group.slug}</span></td>
						<td>{group.owner ?? '—'}</td>
						<td class="num">{group.members}</td>
						<td class="num">{group.games30d}</td>
						<td class="num">{group.games}</td>
						<td>{timeAgo(group.lastGameAt)}</td>
						<td>{formatDate(group.createdAt)}</td>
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
</style>
