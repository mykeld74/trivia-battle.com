<script lang="ts">
	import { invalidateAll } from '$app/navigation'
	import { authClient } from '$lib/auth-client'

	type Provider = 'google'
	type Props = { providers: string[]; available: Record<Provider, boolean>; otherWaysIn: number }
	let { providers, available, otherWaysIn }: Props = $props()

	const labels: Record<Provider, string> = { google: 'Google' }
	const shown = $derived(
		(Object.keys(labels) as Provider[]).filter((id) => available[id] || providers.includes(id))
	)
	let busy = $state(false)
	let errorMessage = $state('')

	async function link(provider: Provider) {
		busy = true
		errorMessage = ''
		const result = await authClient.linkSocial({ provider, callbackURL: '/profile' })
		if (result.error) errorMessage = result.error.message ?? `Couldn't connect ${labels[provider]}.`
		busy = false
	}

	async function unlink(provider: Provider) {
		busy = true
		errorMessage = ''
		const result = await authClient.unlinkAccount({ providerId: provider })
		busy = false
		if (result.error)
			errorMessage = result.error.message ?? `Couldn't disconnect ${labels[provider]}.`
		else await invalidateAll()
	}
</script>

{#if shown.length > 0}
	<section class="card layoutStack" aria-labelledby="linkedHeading">
		<h2 id="linkedHeading">Connected accounts</h2>
		<ul class="layoutStack">
			{#each shown as provider (provider)}
				<li class="layoutRow">
					<strong>{labels[provider]}</strong>
					{#if providers.includes(provider)}
						<button
							class="buttonGhost"
							type="button"
							onclick={() => unlink(provider)}
							disabled={busy || otherWaysIn < 2}
							title={otherWaysIn < 2 ? 'Add another way to sign in first' : undefined}
							>Disconnect</button
						>
					{:else}
						<button class="buttonGhost" type="button" onclick={() => link(provider)} disabled={busy}
							>Connect</button
						>
					{/if}
				</li>
			{/each}
		</ul>
		{#if errorMessage}<p class="status buttonDanger" role="alert">{errorMessage}</p>{/if}
	</section>
{/if}

<style>
	li {
		justify-content: space-between;
	}
</style>
