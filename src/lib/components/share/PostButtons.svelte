<script lang="ts">
	import { shareLinks } from '$lib/share-scores'

	type Props = {
		text: string
		/** The published scoreboard, which each app shows as a picture. */
		link: string
		onnotice: (message: string) => void
	}

	let { text, link, onnotice }: Props = $props()

	async function copy(message = 'Copied. Paste it into Slack or anywhere else.') {
		try {
			await navigator.clipboard.writeText(`${text}\n${link}`)
			onnotice(message)
		} catch {
			onnotice(`Couldn’t copy. Your link is ${link}`)
		}
	}
</script>

<div class="buttons">
	<button type="button" class="buttonPrimary" onclick={() => copy()}>Copy for Slack</button>
	<!-- eslint-disable svelte/no-navigation-without-resolve -- external share pages -->
	{#each shareLinks(text, link) as network (network.name)}
		<a
			class="buttonGhost"
			href={network.href}
			target="_blank"
			rel="noopener noreferrer"
			onclick={() =>
				network.copyFirst &&
				copy('Facebook can’t be pre-filled, so your post was copied. Paste it there.')}
			>{network.name}</a
		>
	{/each}
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
</div>

<style>
	.buttons {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
</style>
