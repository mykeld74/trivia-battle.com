<script lang="ts">
	import type { ActionResult } from '@sveltejs/kit'
	import { goto, preloadData } from '$app/navigation'
	import { resolve } from '$app/paths'
	import Modal from '$lib/components/Modal.svelte'
	import ContactForm from './ContactForm.svelte'

	let { open, onclose }: { open: boolean; onclose: () => void } = $props()

	type Data = { user: { name: string; email: string } | null; siteKey: string | null }
	type Form = { message?: string; values?: Record<string, string> }

	let data = $state<Data | null>(null)
	let form = $state<Form | null>(null)
	let sent = $state(false)

	// The form needs what the contact page loads: who's signed in, and the spam check's key.
	async function load() {
		const result = await preloadData(resolve('/contact')).catch(() => null)
		if (result?.type === 'loaded' && result.status === 200) data = result.data as Data
		else await goto(resolve('/contact'))
	}

	$effect(() => {
		if (open) load()
	})

	function received(result: ActionResult) {
		if (result.type === 'success') sent = true
		else if (result.type === 'failure') form = result.data as Form
		else form = { ...form, message: 'Your message didn’t send. Try again in a moment.' }
	}

	// A sent message makes way for a blank form next time; an unsent one is kept.
	function close() {
		onclose()
		if (sent) {
			sent = false
			form = null
		}
	}
</script>

<Modal {open} title="Contact us" onclose={close} width="38rem">
	{#if sent}
		<p class="status statusSuccess" role="status">Thanks, your message is on its way.</p>
		<button class="buttonPrimary" type="button" onclick={close}>Done</button>
	{:else if data}
		<ContactForm
			user={data.user}
			topic={null}
			siteKey={data.siteKey}
			{form}
			action={resolve('/contact')}
			onresult={received}
		/>
	{:else}
		<p class="muted" role="status">Loading…</p>
	{/if}
</Modal>
