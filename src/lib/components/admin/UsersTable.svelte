<script lang="ts">
	import { resolve } from '$app/paths'
	import { timeAgo } from '$lib/admin'
	import { planLabel } from '$lib/game-setup'
	import { formatDate } from '$lib/leaderboard'
	import type { AdminUserRow } from '$lib/server/admin-stats'

	let { users }: { users: AdminUserRow[] } = $props()
</script>

{#if users.length === 0}
	<p class="muted">No users match.</p>
{:else}
	<div class="tableWrap">
		<table>
			<thead>
				<tr>
					<th scope="col">User</th>
					<th scope="col">Last seen</th>
					<th scope="col" class="num">Games (30 days)</th>
					<th scope="col" class="num">Games total</th>
					<th scope="col" class="num">Hosted</th>
					<th scope="col" class="num">Groups</th>
					<th scope="col">Plan</th>
					<th scope="col">Signs in with</th>
					<th scope="col">Joined</th>
				</tr>
			</thead>
			<tbody>
				{#each users as user (user.id)}
					<tr>
						<td>
							<a href={resolve('/(app)/admin/users/[userId]', { userId: user.id })}>
								{user.name || user.email}
							</a>
							<span class="muted email">{user.email}</span>
							<span class="tags">
								{#if user.role === 'admin'}<span class="status">Admin</span>{/if}
								{#if user.banned}<span class="status buttonDanger">Suspended</span>{/if}
								{#if !user.emailVerified}<span class="status">Unverified</span>{/if}
							</span>
						</td>
						<td>{timeAgo(user.lastSeenAt)}</td>
						<td class="num">{user.gamesPlayed30d}</td>
						<td class="num">{user.gamesPlayed}</td>
						<td class="num">{user.gamesHosted}</td>
						<td class="num">{user.groups}</td>
						<td>{planLabel(user.plan)}</td>
						<td>{user.signInMethods.join(', ') || '—'}</td>
						<td>{formatDate(user.createdAt)}</td>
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
	td a {
		font-weight: 700;
		color: var(--text);
	}
	.email {
		display: block;
		font-size: 0.85rem;
	}
	.tags {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
		margin-top: 0.35rem;
	}
	.tags:empty {
		display: none;
	}
</style>
