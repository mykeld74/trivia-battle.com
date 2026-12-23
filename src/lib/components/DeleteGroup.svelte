<script lang="ts">
	import { enhance } from '$app/forms'

	let { name, message }: { name: string; message?: string } = $props()
	let typed = $state('')
</script>

<section class="card dashboardCard layoutStack" aria-labelledby="deleteHeading">
	<h2 id="deleteHeading">Delete this group</h2>
	<p class="muted">
		Removes the group, its members, invitations, seasons, leaderboard and shared scoreboard links
		for good. This frees one of your group places. Games you've already set up today still count
		toward your daily limit.
	</p>
	<form method="POST" action="?/deleteGroup" use:enhance class="layoutStack">
		<label class="layoutStack">
			<span>Type <strong>{name}</strong> to confirm</span>
			<input name="confirmName" bind:value={typed} autocomplete="off" required />
		</label>
		<button class="buttonDanger" type="submit" disabled={typed.trim() !== name.trim()}>
			Delete group permanently
		</button>
	</form>
	{#if message}
		<p class="status buttonDanger" role="alert">{message}</p>
	{/if}
</section>
