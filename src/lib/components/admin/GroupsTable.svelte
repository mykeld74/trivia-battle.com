<script lang="ts">
	import { enhance } from '$app/forms'
	import { timeAgo } from '$lib/admin'
	import { PLANS, PLAN_IDS } from '$lib/game-setup'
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
					<th scope="col">Plan</th>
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
						<td>
							<form method="POST" action="?/setPlan" use:enhance class="planForm">
								<input type="hidden" name="orgId" value={group.id} />
								<select name="plan" aria-label="Plan for {group.name}" value={group.plan}>
									{#each PLAN_IDS as id (id)}
										<option value={id}>{PLANS[id].label}</option>
									{/each}
								</select>
								<button class="buttonGhost" type="submit">Save</button>
							</form>
						</td>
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
	.planForm {
		display: grid;
		grid-auto-flow: column;
		gap: 0.4rem;
		align-items: center;
	}
	button {
		min-height: 36px;
		padding: 0.35rem 0.7rem;
		font-size: 0.85rem;
		white-space: nowrap;
	}
</style>
