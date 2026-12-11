<script lang="ts">
	import { enhance } from '$app/forms'
	import { goto } from '$app/navigation'
	import { page } from '$app/state'
	import { resolve } from '$app/paths'
	import { authClient } from '$lib/auth-client'
	import AuthShell from '$lib/components/auth/AuthShell.svelte'

	let { data, form } = $props()

	async function switchAccount() {
		await authClient.signOut()
		// The page sends signed-out visitors to sign in and then straight back here.
		await goto(page.url.pathname, { invalidateAll: true })
	}
</script>

<svelte:head>
	<title>{data.wrongAccount ? 'Wrong account' : `Join ${data.groupName}`} · Trivia Battle</title>
	<meta
		name="description"
		content={data.wrongAccount
			? 'This invitation was sent to a different email. Sign out and use the invited account.'
			: `Accept your invitation to join ${data.groupName} on Trivia Battle.`}
	/>
</svelte:head>

<AuthShell headline={['You’re invited', 'to play.']}>
	<div class="layoutStack">
		{#if data.wrongAccount}
			<h1>Wrong account</h1>
			<p class="muted">
				This invitation was sent to {data.invitedEmail}, but you're signed in as {data.signedInAs}.
			</p>
			<button class="buttonPrimary" type="button" onclick={() => void switchAccount()}>
				Sign out and use the invited account
			</button>
		{:else}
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
		{/if}
		{#if form?.message}<p class="status buttonDanger">{form.message}</p>{/if}
	</div>
</AuthShell>
