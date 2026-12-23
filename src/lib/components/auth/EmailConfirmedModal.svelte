<script lang="ts">
	import { goto } from '$app/navigation'
	import { page } from '$app/state'
	import Modal from '$lib/components/Modal.svelte'
	import { CONFIRMED_PARAM, wasJustConfirmed } from '$lib/email-confirmed'

	function close() {
		// Takes the mark off the address, so a reload doesn't show this again.
		const url = new URL(page.url)
		url.searchParams.delete(CONFIRMED_PARAM)
		// The address being left is this same page, so there is no route to resolve.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		goto(url, { replaceState: true, noScroll: true, keepFocus: true })
	}
</script>

<Modal open={wasJustConfirmed(page.url)} title="Email confirmed" onclose={close}>
	<p>Thanks, your email address is confirmed. You're all set to play.</p>
	<button class="buttonPrimary" type="button" onclick={close}>Got it</button>
</Modal>
