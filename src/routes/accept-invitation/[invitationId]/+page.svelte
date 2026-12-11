<script lang="ts">
	import { enhance } from '$app/forms'
	import { resolve } from '$app/paths'
	import AuthShell from '$lib/components/auth/AuthShell.svelte'

	let { data, form } = $props()
</script>

<svelte:head>
	<title>Invitation · Trivia Battle</title>
</svelte:head>

<AuthShell headline={['You’re invited', 'to play.']}>
	<div class="layoutStack">
		<h1>{data.groupName}</h1>
		{#if data.status === 'pending'}
			<p class="muted">Join this group as {data.signedInAs}?</p>
			<form method="POST" class="layoutRow" use:enhance>
				<button class="buttonPrimary" formaction="?/accept">Accept</button>
				<button class="buttonGhost" formaction="?/decline">Decline</button>
			</form>
		{:else if data.status === 'accepted'}
			<p class="muted">You're already in this group.</p>
			<a class="buttonPrimary" href={resolve(`/orgs/${data.groupSlug}`)}>Open group</a>
		{:else}
			<p class="muted">This invitation is {data.status}. Ask for a new one.</p>
		{/if}
		{#if form?.message}<p class="status buttonDanger">{form.message}</p>{/if}
	</div>
</AuthShell>
