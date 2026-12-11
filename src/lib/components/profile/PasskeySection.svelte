<script lang="ts">
	import { invalidateAll } from '$app/navigation'
	import { authClient } from '$lib/auth-client'
	import { formatDate } from '$lib/leaderboard'

	type Passkey = { id: string; name: string; synced: boolean; createdAt: string | null }
	let { passkeys }: { passkeys: Passkey[] } = $props()

	let busy = $state(false)
	let errorMessage = $state('')

	function deviceName(): string {
		const agent = navigator.userAgent
		if (/iPhone|iPad/.test(agent)) return 'iPhone or iPad'
		if (/Mac/.test(agent)) return 'Mac'
		if (/Android/.test(agent)) return 'Android'
		if (/Windows/.test(agent)) return 'Windows'
		return 'Passkey'
	}

	async function run(task: () => Promise<{ error: { message?: string } | null } | undefined>) {
		busy = true
		errorMessage = ''
		const result = await task()
		busy = false
		if (result?.error) errorMessage = result.error.message ?? 'That did not work.'
		else await invalidateAll()
	}

	const add = () => run(() => authClient.passkey.addPasskey({ name: deviceName() }))
	const remove = (passkey: Passkey) => {
		if (!confirm(`Remove "${passkey.name}"? You won't be able to sign in with it.`)) return
		return run(() => authClient.passkey.deletePasskey({ id: passkey.id }))
	}
</script>

<section class="card layoutStack" aria-labelledby="passkeyHeading">
	<h2 id="passkeyHeading">Passkeys</h2>
	<p class="muted">
		Sign in with Face ID, Touch ID, Windows Hello or your phone instead of a password.
	</p>
	{#if passkeys.length > 0}
		<ul class="layoutStack">
			{#each passkeys as passkey (passkey.id)}
				<li class="layoutRow">
					<span>
						<strong>{passkey.name}</strong>
						<span class="muted">
							· added {formatDate(passkey.createdAt)}{passkey.synced ? ' · synced' : ''}
						</span>
					</span>
					<button class="buttonGhost" type="button" onclick={() => remove(passkey)} disabled={busy}
						>Remove</button
					>
				</li>
			{/each}
		</ul>
	{/if}
	<button class="buttonGhost" type="button" onclick={add} disabled={busy}>
		{busy ? 'Waiting for your device…' : 'Add a passkey'}
	</button>
	{#if errorMessage}<p class="status buttonDanger" role="alert">{errorMessage}</p>{/if}
</section>

<style>
	li {
		justify-content: space-between;
	}
</style>
