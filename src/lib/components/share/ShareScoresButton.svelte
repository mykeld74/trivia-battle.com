<script lang="ts">
	import Modal from '$lib/components/Modal.svelte'
	import ShareScoresPanel from './ShareScoresPanel.svelte'
	import type { Scoreboard } from '$lib/share-scores'

	let { scoreboard, orgSlug }: { scoreboard: Scoreboard; orgSlug: string } = $props()

	let open = $state(false)
</script>

{#if scoreboard.rows.length > 0}
	<button type="button" class="buttonGhost" onclick={() => (open = true)}>Share scores</button>
	<Modal {open} title="Share scores" width="40rem" onclose={() => (open = false)}>
		{#if open}
			<ShareScoresPanel {scoreboard} {orgSlug} />
		{/if}
	</Modal>
{/if}
