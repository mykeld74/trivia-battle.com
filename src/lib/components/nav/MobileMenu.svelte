<script lang="ts">
	import type { Snippet } from 'svelte'
	import { afterNavigate } from '$app/navigation'

	let { children }: { children: Snippet } = $props()

	let panel: HTMLElement | undefined = $state()
	let open = $state(false)

	function close() {
		if (open) panel?.hidePopover()
	}

	afterNavigate(close)
</script>

<!-- A popover closes itself on Escape and on a tap outside it. -->
<button
	class="iconButton menuButton"
	type="button"
	popovertarget="mobileMenu"
	aria-expanded={open}
	aria-label={open ? 'Close menu' : 'Open menu'}
>
	<svg viewBox="0 0 24 24" aria-hidden="true">
		{#if open}
			<path d="M6 6l12 12M18 6 6 18"></path>
		{:else}
			<path d="M4 7h16M4 12h16M4 17h16"></path>
		{/if}
	</svg>
</button>

<!-- A tap on any link or button inside closes the menu, including links within this page. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div
	id="mobileMenu"
	class="menuPanel"
	popover="auto"
	bind:this={panel}
	ontoggle={(event) => (open = event.newState === 'open')}
	onclick={(event) => (event.target as HTMLElement).closest('a, button') && close()}
>
	<nav aria-label="Menu">{@render children()}</nav>
</div>

<style>
	.menuButton {
		display: none;
	}

	.menuPanel {
		position: fixed;
		inset: 4rem 0.75rem auto auto;
		width: min(17rem, calc(100vw - 1.5rem));
		max-height: calc(100dvh - 5rem);
		margin: 0;
		padding: 0.5rem;
		overflow-y: auto;
		border: 1px solid var(--lineStrong);
		border-radius: var(--radius);
		background: var(--surface);
		color: var(--text);
		box-shadow: 0 18px 40px rgb(0 0 0 / 0.35);
	}

	nav {
		display: grid;
		gap: 0.25rem;
	}

	/* Links and buttons passed in by the header. */
	nav :global(a),
	nav :global(button) {
		display: flex;
		align-items: center;
		justify-content: flex-start;
		min-height: 48px;
		padding: 0 0.9rem;
		border: 0;
		border-radius: var(--radiusSmall);
		font-weight: 700;
		color: var(--textSoft);
	}

	nav :global(a:hover),
	nav :global(button:hover:not(:disabled)) {
		background: var(--surfaceRaised);
		color: var(--text);
	}

	nav :global(a.active) {
		background: var(--surfaceRaised);
		color: var(--text);
		box-shadow: inset 3px 0 0 var(--marquee);
	}

	nav :global(a.buttonPrimary) {
		justify-content: center;
		margin-top: 0.25rem;
		background: var(--marquee);
		color: var(--onAccent);
	}

	@media (max-width: 760px) {
		.menuButton {
			display: inline-flex;
		}
	}
</style>
