<script lang="ts">
	import { resolve } from '$app/paths'
	import { timeAgo } from '$lib/admin'
	import AdminUserActions from '$lib/components/admin/AdminUserActions.svelte'
	import { formatDate } from '$lib/leaderboard'

	let { data, form } = $props()
	const user = $derived(data.user)
</script>

<svelte:head>
	<title>{user.name || user.email} · Admin · Trivia Battle</title>
	<meta
		name="description"
		content="Games, sessions, and account details for {user.name || user.email}."
	/>
</svelte:head>

<section class="page">
	<header class="pageHeader">
		<div>
			<p class="eyebrow eyebrowAccent"><a href={resolve('/admin')}>Admin</a> / User</p>
			<h1 class="display title">{user.name || user.email}</h1>
		</div>
		<p>
			{user.email}
			{user.emailVerified ? '(verified)' : '(not verified)'}{user.phone ? ` · ${user.phone}` : ''}
		</p>
	</header>

	<div class="columns">
		<section class="card layoutStack">
			<h2>Activity</h2>
			<dl>
				<dt>Last seen</dt>
				<dd>{timeAgo(user.lastSeenAt)}</dd>
				<dt>Joined</dt>
				<dd>{formatDate(user.createdAt)}</dd>
				<dt>Games played</dt>
				<dd>{user.gamesPlayed} ({user.gamesPlayed30d} in the last 30 days)</dd>
				<dt>Games hosted</dt>
				<dd>{user.gamesHosted}</dd>
				<dt>Signed-in devices</dt>
				<dd>{data.activeSessions}</dd>
				<dt>Signs in with</dt>
				<dd>{user.signInMethods.join(', ') || '—'}</dd>
			</dl>
			<h3>Groups</h3>
			{#if data.memberships.length === 0}
				<p class="muted">Not in any group.</p>
			{:else}
				<ul class="layoutStack">
					{#each data.memberships as membership (membership.slug)}
						<li>{membership.name} <span class="muted">· {membership.role}</span></li>
					{/each}
				</ul>
			{/if}
			<h3>Recent games</h3>
			{#if data.recentGames.length === 0}
				<p class="muted">No finished games yet.</p>
			{:else}
				<ul class="layoutStack">
					{#each data.recentGames as game (game.id)}
						<li>
							{game.groupName} · {game.score} pts
							<span class="muted">· {formatDate(game.endedAt)}</span>
						</li>
					{/each}
				</ul>
			{/if}
		</section>

		<AdminUserActions {user} {form} />
	</div>
</section>

<style>
	.columns {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
		gap: 1rem;
		align-items: start;
	}
	dl {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 0.5rem 1.25rem;
		margin: 0;
	}
	dt {
		color: var(--muted);
	}
	dd {
		margin: 0;
	}
	.eyebrow a {
		color: inherit;
	}
</style>
