<script lang="ts">
	import type { Snippet } from 'svelte'

	type Props = {
		open: boolean
		title: string
		onclose: () => void
		children: Snippet
		/** Any CSS length; the modal never gets wider than the screen allows. */
		width?: string
	}
	let { open, title, onclose, children, width = '32rem' }: Props = $props()

	const titleId = $props.id()

	let dialog = $state<HTMLDialogElement | null>(null)
	let closing = $state(false)

	const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

	// The exit animation plays first; the dialog really closes when it ends.
	$effect(() => {
		if (!dialog) return
		if (open) {
			closing = false // reopening mid-close cancels the close animation
			if (!dialog.open) dialog.showModal()
		} else if (dialog.open) {
			if (reducedMotion()) dialog.close()
			else closing = true
		}
	})

	function finishClose(event: AnimationEvent) {
		// ignore the backdrop's own animation and anything inside the panel
		if (event.target !== dialog || event.pseudoElement || !closing) return
		closing = false
		dialog?.close()
	}

	function handleCancel(event: Event) {
		event.preventDefault() // Esc: animate out instead of vanishing
		onclose()
	}
</script>

<!-- A click on the dimmed backdrop (the dialog element itself) closes it; Esc does too. -->
<dialog
	bind:this={dialog}
	class:closing
	aria-labelledby={titleId}
	style:--modalWidth={width}
	oncancel={handleCancel}
	onclose={() => open && onclose()}
	onanimationend={finishClose}
	onclick={(event) => event.target === dialog && onclose()}
>
	<div class="panel layoutStack">
		<div class="head">
			<h2 id={titleId}>{title}</h2>
			<button class="buttonGhost" type="button" aria-label="Close" onclick={onclose}>✕</button>
		</div>
		{@render children()}
	</div>
</dialog>

<style>
	dialog {
		width: min(var(--modalWidth), calc(100vw - 2rem));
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
