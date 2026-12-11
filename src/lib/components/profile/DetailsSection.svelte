<script lang="ts">
	import { invalidateAll } from '$app/navigation'
	import { authClient } from '$lib/auth-client'

	let { name, phone }: { name: string; phone: string | null | undefined } = $props()

	// Editable copies of the saved values; reset whenever the saved values change.
	let draftName = $derived(name)
	let draftPhone = $derived(phone ?? '')
	let busy = $state(false)
	let message = $state<{ ok: boolean; text: string } | null>(null)

	async function save() {
		busy = true
		message = null
		const result = await authClient.updateUser({
			name: draftName.trim(),
			phone: draftPhone.trim() || null
		})
		busy = false
		if (result.error) {
			message = { ok: false, text: result.error.message ?? "Couldn't save your details." }
			return
		}
		message = { ok: true, text: 'Saved.' }
		await invalidateAll()
	}
</script>

<form
	class="card layoutStack"
	aria-labelledby="detailsHeading"
	onsubmit={(event) => {
		event.preventDefault()
		void save()
	}}
>
	<h2 id="detailsHeading">Your details</h2>
	<label class="layoutStack">
		<span>Name</span>
		<input autocomplete="name" bind:value={draftName} required maxlength="80" />
	</label>
	<label class="layoutStack">
		<span>Phone <span class="muted">(optional)</span></span>
		<input
			type="tel"
			autocomplete="tel"
			bind:value={draftPhone}
			maxlength="32"
			pattern="[0-9 +().\-]*"
			title="Digits, spaces and + ( ) . - only"
		/>
	</label>
	{#if message}
		<p class="status {message.ok ? 'statusSuccess' : 'buttonDanger'}" role="status">
			{message.text}
		</p>
	{/if}
	<button class="buttonPrimary" type="submit" disabled={busy}>
		{busy ? 'Saving…' : 'Save details'}
	</button>
</form>
