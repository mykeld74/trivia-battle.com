<script lang="ts">
	import { resolve } from '$app/paths'
	import GamesChart from '$lib/components/admin/GamesChart.svelte'
	import GroupsTable from '$lib/components/admin/GroupsTable.svelte'
	import StatTiles from '$lib/components/admin/StatTiles.svelte'
	import UsersTable from '$lib/components/admin/UsersTable.svelte'

	let { data, form } = $props()

	const tiles = $derived([
		{
			label: 'Users',
			value: data.overview.users,
			detail: `${data.overview.newUsers7d} new this week`
		},
		{
			label: 'Active users',
			value: data.overview.activeUsers7d,
			detail: `last 7 days · ${data.overview.activeUsers30d} in 30 days`
		},
		{ label: 'Groups', value: data.overview.groups },
		{
			label: 'Games played',
			value: data.overview.games7d,
			detail: `last 7 days · ${data.overview.games30d} in 30 · ${data.overview.gamesAllTime} ever`
		}
	])
</script>

<svelte:head>
	<title>Admin · Trivia Battle</title>
	<meta name="description" content="Users, groups, and games played across Trivia Battle." />
</svelte:head>

<section class="page">
	<header class="pageHeader">
		<div>
			<p class="eyebrow eyebrowAccent">Admin</p>
			<h1 class="display title">Everything at a glance</h1>
		</div>
		<p>Who's playing, how often, and in which groups. "Active" means signed in or used the site.</p>
	</header>

	<StatTiles {tiles} />
	<GamesChart days={data.daily} />

	<section class="card layoutStack" aria-labelledby="usersHeading">
		<div class="sectionHead">
			<h2 id="usersHeading">Users</h2>
			<form method="GET" action={resolve('/admin')} role="search">
				<label class="visuallyHidden" for="userSearch">Search users</label>
				<input
					id="userSearch"
					name="q"
					type="search"
					placeholder="Name or email"
					value={data.search}
				/>
				<button class="buttonGhost" type="submit">Search</button>
			</form>
		</div>
		<UsersTable users={data.users} />
	</section>

	<section class="card layoutStack" aria-labelledby="groupsHeading">
		<h2 id="groupsHeading">Groups</h2>
		<p class="muted">
			A group's limits come from its owner's plan. Change a plan from the owner's user page.
		</p>
		{#if form?.deleted}
			<p class="status statusSuccess" role="status">Deleted {form.deleted}.</p>
		{:else if form?.message}
			<p class="status buttonDanger" role="alert">{form.message}</p>
		{/if}
		<GroupsTable groups={data.groups} />
	</section>
</section>

<style>
	.sectionHead {
		display: grid;
		grid-template-columns: 1fr auto;
		align-items: center;
		gap: 1rem;
	}
	form {
		display: grid;
		grid-template-columns: minmax(10rem, 18rem) auto;
		gap: 0.5rem;
	}
	.visuallyHidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
	@media (max-width: 640px) {
		.sectionHead {
			grid-template-columns: 1fr;
		}
	}
</style>
