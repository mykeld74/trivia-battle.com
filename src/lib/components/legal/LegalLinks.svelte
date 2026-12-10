<script lang="ts">
	import { resolve } from '$app/paths'
	import { privacy } from '$lib/legal/privacy'
	import { terms } from '$lib/legal/terms'
	import { LEGAL } from '$lib/legal/config'
	import LegalText from './LegalText.svelte'
	import { fade } from 'svelte/transition'

	/** footer: copyright and links. agreement: "By creating an account you agree to…" */
	let { mode = 'footer' }: { mode?: 'footer' | 'agreement' } = $props()

	const docs = { terms, privacy }
	type Slug = keyof typeof docs

	let dialog = $state<HTMLDialogElement | null>(null)
	let open = $state<Slug>('terms')
	let scroller = $state<HTMLDivElement | null>(null)
	let closing = $state(false)

	const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

	function show(slug: Slug) {
		open = slug
		closing = false // reopening mid-close cancels the close animation
		if (!dialog?.open) dialog?.showModal()
		scroller?.scrollTo({ top: 0 })
	}

	// Play the exit animation first; the dialog really closes when it ends.
	function close() {
		if (!dialog?.open || closing) return
		if (reducedMotion()) dialog.close()
		else closing = true
	}

	function finishClose(event: AnimationEvent) {
		// ignore the backdrop's own animation and anything inside the panel
		if (event.target !== dialog || event.pseudoElement || !closing) return
		closing = false
		dialog?.close()
	}

	function handleCancel(event: Event) {
		event.preventDefault() // Esc: animate out instead of vanishing
		close()
	}

	// Plain links still work (they go to /terms and /privacy); with JS they open the modal.
	function handleClick(event: MouseEvent, slug: Slug) {
		if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
		event.preventDefault()
		show(slug)
	}

	// Links between the two documents swap the modal's content instead of navigating.
	function handleInnerClick(event: MouseEvent) {
		const link = (event.target as HTMLElement).closest<HTMLAnchorElement>('[data-legal-link]')
		const slug = link?.dataset.legalLink
		if (slug === 'terms' || slug === 'privacy') {
			event.preventDefault()
			show(slug)
		}
	}

	function closeOnBackdrop(event: MouseEvent) {
		if (event.target === dialog) close()
	}
</script>

{#snippet link(slug: Slug, label: string)}
	<a
		href={slug === 'terms' ? resolve('/terms') : resolve('/privacy')}
		onclick={(event) => handleClick(event, slug)}>{label}</a
	>
{/snippet}

{#if mode === 'agreement'}
	<p class="agreement">
		By creating an account you agree to the {@render link('terms', 'Terms of Use')} and
		{@render link('privacy', 'Privacy Policy')}.
	</p>
{:else}
	<nav class="legalLinks" aria-label="Legal">
		<span>© {new Date().getFullYear()} {LEGAL.operator}</span>
		{@render link('terms', 'Terms of Use')}
		{@render link('privacy', 'Privacy Policy')}
	</nav>
{/if}

<dialog
	bind:this={dialog}
	class="legalDialog"
	class:closing
	aria-labelledby="legal-title"
	onclick={closeOnBackdrop}
	oncancel={handleCancel}
	onanimationend={finishClose}
>
	<div class="panel">
		<div class="bar">
			<div class="tabs" role="tablist" aria-label="Document">
				{#each Object.values(docs) as doc (doc.slug)}
					<button
						type="button"
						role="tab"
						aria-selected={open === doc.slug}
						class:active={open === doc.slug}
						onclick={() => show(doc.slug)}>{doc.title}</button
					>
				{/each}
			</div>
			<button type="button" class="close" aria-label="Close" onclick={close}>✕</button>
		</div>
		<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
		<div class="body" bind:this={scroller} onclick={handleInnerClick}>
			{#key open}
				<div in:fade={{ duration: reducedMotion() ? 0 : 160 }}>
					<LegalText doc={docs[open]} headingId="legal-title" />
				</div>
			{/key}
		</div>
	</div>
</dialog>

<style>
	.legalLinks {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1.25rem;
		font-size: 0.8125rem;
		color: var(--muted);
	}

	.agreement {
		margin: 0;
		font-size: 0.875rem;
		color: var(--muted);
	}

	.agreement a {
		color: var(--accentText);
		text-underline-offset: 3px;
	}

	.legalLinks a {
		color: inherit;
		text-underline-offset: 3px;
	}

	.legalLinks a:hover {
		color: var(--text);
	}

	dialog {
		width: min(760px, calc(100vw - 2rem));
		max-height: min(86dvh, 900px);
		box-sizing: border-box;
		overflow: hidden; /* only .body scrolls */
		padding: 0;
		border: 1px solid var(--lineStrong);
		border-radius: var(--radius);
		background: var(--surface);
		color: var(--text);
	}

	dialog::backdrop {
		background: rgb(8 7 12 / 0.7);
		backdrop-filter: blur(3px);
	}

	/* Open: rise and settle. Close (.closing): drop away, then the dialog closes on animationend. */
	dialog[open] {
		animation: legalIn 260ms cubic-bezier(0.2, 0.9, 0.3, 1.15);
	}

	dialog[open]::backdrop {
		animation: backdropIn 260ms ease-out;
	}

	dialog.closing {
		animation: legalOut 180ms ease-in forwards;
	}

	dialog.closing::backdrop {
		animation: backdropOut 180ms ease-in forwards;
	}

	@keyframes legalIn {
		from {
			opacity: 0;
			transform: translateY(24px) scale(0.96);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}

	@keyframes legalOut {
		from {
			opacity: 1;
			transform: none;
		}
		to {
			opacity: 0;
			transform: translateY(16px) scale(0.97);
		}
	}

	@keyframes backdropIn {
		from {
			opacity: 0;
		}
	}

	@keyframes backdropOut {
		to {
			opacity: 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		dialog[open],
		dialog[open]::backdrop,
		dialog.closing,
		dialog.closing::backdrop {
			animation: none;
		}
	}

	/* Lock the page behind the modal so only the modal's text scrolls. The gutter keeps the
	   page's scrollbar space, so the layout doesn't jump sideways when it opens. */
	:global(html:has(dialog.legalDialog[open])) {
		overflow: hidden;
		scrollbar-gutter: stable;
	}

	/* display only while open, so the closed dialog stays hidden */
	dialog[open] {
		display: flex;
		flex-direction: column;
	}

	.panel {
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		flex: 1;
		min-height: 0;
	}

	.bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.75rem 1rem 0.75rem 1.5rem;
		border-bottom: 1px solid var(--line);
	}

	.tabs {
		display: flex;
		gap: 0.4rem;
	}

	.tabs button {
		min-height: 38px;
		padding: 0.35rem 0.85rem;
		border-width: 1px;
		border-color: var(--line);
		color: var(--muted);
	}

	.tabs button.active {
		background: var(--marquee);
		border-color: var(--marquee);
		color: var(--onAccent);
	}

	.close {
		min-height: 38px;
		width: 38px;
		padding: 0;
		border-width: 1px;
	}

	.body {
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 1.75rem 1.5rem 2.25rem;
	}
</style>
