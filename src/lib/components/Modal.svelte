<script lang="ts">
	import type { Snippet } from 'svelte'

	type Props = { open: boolean; title: string; onclose: () => void; children: Snippet }
	let { open, title, onclose, children }: Props = $props()

	let dialog = $state<HTMLDialogElement | null>(null)

	$effect(() => {
		if (!dialog) return
		if (open && !dialog.open) dialog.showModal()
		if (!open && dialog.open) dialog.close()
	})
</script>

<!-- A click on the dimmed backdrop (the dialog element itself) closes it; Esc does too. -->
<dialog
	bind:this={dialog}
	aria-labelledby="modal-title"
	{onclose}
	onclick={(event) => event.target === dialog && onclose()}
>
	<div class="panel layoutStack">
		<div class="head">
			<h2 id="modal-title">{title}</h2>
			<button class="buttonGhost" type="button" aria-label="Close" onclick={onclose}>✕</button>
		</div>
		{@render children()}
	</div>
</dialog>

<style>
	dialog {
		width: min(32rem, calc(100vw - 2rem));
		padding: 0;
		border: 1px solid var(--lineStrong);
		border-radius: var(--radius);
		background: var(--surface);
		color: var(--text);
	}

	dialog::backdrop {
		background: oklch(0.1 0.01 280 / 0.7);
	}

	.panel {
		padding: 1.5rem;
	}

	.head {
		display: grid;
		grid-template-columns: 1fr auto;
		align-items: center;
		gap: 1rem;
	}
</style>
