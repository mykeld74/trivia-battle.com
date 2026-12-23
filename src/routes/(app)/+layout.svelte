<script lang="ts">
	import LegalLinks from '$lib/components/legal/LegalLinks.svelte'
	import { onMount } from 'svelte'
	import AppHeader from '$lib/components/nav/AppHeader.svelte'
	import GameInvitePrompt from '$lib/components/game/GameInvitePrompt.svelte'
	import { gameAlerts } from '$lib/game-alerts.svelte'
	import { unlockSounds } from '$lib/game-sounds'

	let { children, data } = $props()

	onMount(() => gameAlerts.start())
</script>

<!-- Browsers only play sound after a tap or key press, so ready it on the first one. -->
<svelte:window onpointerdown={unlockSounds} onkeydown={unlockSounds} />

<div class="appShell">
	<AppHeader user={data.user} />

	<main class="appMain">
		{@render children()}
		<GameInvitePrompt />
	</main>

	<footer class="appFooter">
		<div class="appFooterInner"><LegalLinks /></div>
	</footer>
</div>

<style>
	.appFooter {
		border-top: 1px solid var(--line);
	}

	/* lines up with the header's content width */
	.appFooterInner {
		max-width: 1280px;
		margin-inline: auto;
		padding: 1.25rem 2rem 1.75rem;
	}

	@media (max-width: 760px) {
		.appFooterInner {
			padding-inline: 1.25rem;
		}
	}
</style>
