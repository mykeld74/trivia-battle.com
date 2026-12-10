<script lang="ts">
	import type { LegalDocument } from '$lib/legal/config'

	type Props = { doc: LegalDocument; headingId?: string }

	let { doc, headingId }: Props = $props()

	type Piece = { text: string; href?: string }

	// Splits "see [the license](https://…)" into plain text and link pieces (no HTML injection).
	function pieces(text: string): Piece[] {
		const out: Piece[] = []
		const pattern = /\[([^\]]+)\]\(([^)\s]+)\)/g
		let last = 0
		for (const match of text.matchAll(pattern)) {
			if (match.index > last) out.push({ text: text.slice(last, match.index) })
			out.push({ text: match[1], href: match[2] })
			last = match.index + match[0].length
		}
		if (last < text.length) out.push({ text: text.slice(last) })
		return out
	}
</script>

{#snippet rich(text: string)}
	{#each pieces(text) as piece, index (index)}
		{#if piece.href}
			{@const external = piece.href.startsWith('http')}
			<!-- eslint-disable svelte/no-navigation-without-resolve -- links come from the legal text itself -->
			<a
				href={piece.href}
				target={external ? '_blank' : undefined}
				rel={external ? 'noopener noreferrer' : undefined}
				data-legal-link={external ? undefined : piece.href.slice(1)}>{piece.text}</a
			>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		{:else}{piece.text}{/if}
	{/each}
{/snippet}

<article class="legal">
	<header>
		<h1 id={headingId} class="display">{doc.title}</h1>
		<p class="muted">Last updated {doc.updated}</p>
		<p class="summary">{doc.summary}</p>
	</header>

	{#each doc.sections as section, index (section.heading)}
		<section>
			<h2>{index + 1}. {section.heading}</h2>
			{#each section.blocks as block, blockIndex (blockIndex)}
				{#if typeof block === 'string'}
					<p>{@render rich(block)}</p>
				{:else}
					<ul>
						{#each block.list as item, itemIndex (itemIndex)}
							<li>{@render rich(item)}</li>
						{/each}
					</ul>
				{/if}
			{/each}
		</section>
	{/each}
</article>

<style>
	.legal {
		display: grid;
		gap: 1.75rem;
		max-width: 68ch;
		line-height: 1.6;
	}

	header {
		display: grid;
		gap: 0.6rem;
	}

	h1 {
		font-size: clamp(2.25rem, 5vw, 3.25rem);
	}

	.summary {
		padding: 1rem 1.25rem;
		border-left: 4px solid var(--marquee);
		border-radius: var(--radiusSmall);
		background: var(--surfaceRaised);
		color: var(--textSoft);
	}

	section {
		display: grid;
		gap: 0.6rem;
	}

	h2 {
		font-size: 1.15rem;
	}

	p,
	li {
		color: var(--textSoft);
	}

	ul {
		display: grid;
		gap: 0.35rem;
		margin: 0;
		padding-left: 1.25rem;
	}

	a {
		color: var(--accentText);
		text-underline-offset: 3px;
	}
</style>
