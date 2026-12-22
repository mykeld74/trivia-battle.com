<script lang="ts">
	import { goto } from '$app/navigation'
	import { page } from '$app/state'
	import Modal from '$lib/components/Modal.svelte'
	import { gameAlerts } from '$lib/game-alerts.svelte'

	// Not worth interrupting someone who is already in that game.
	const invite = $derived(
		gameAlerts.invites.find((game) => !page.url.pathname.includes(game.gameId))
	)

	async function join() {
		if (!invite) return
		const target = `/orgs/${invite.orgSlug}/games/${invite.gameId}`
		await gameAlerts.respond(invite.gameId, true)
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		await goto(target)
	}

	const decline = () => invite && void gameAlerts.respond(invite.gameId, false)

	// Keeps the text in place while the modal animates out after the invite is answered.
	let shown = $state<typeof invite>()
	$effect(() => {
		if (invite) shown = invite
	})
</script>

<Modal open={Boolean(invite)} title="You're invited to play" onclose={decline}>
	{#if shown}
		<p>
			<strong>{shown.invitedBy}</strong> invited you to a game in
			<strong>{shown.orgName}</strong>.
		</p>
		<div class="layoutRow">
			<button class="buttonPrimary" type="button" onclick={join}>Join game</button>
			<button class="buttonGhost" type="button" onclick={decline}>Not now</button>
		</div>
	{/if}
</Modal>
