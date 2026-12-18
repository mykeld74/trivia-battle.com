<script lang="ts">
	import type { Snippet } from 'svelte'
	import { resolve } from '$app/paths'
	import { page } from '$app/state'
	import { formatQuestionCount } from '$lib/trivia-format'
	import LogoMark from '$lib/components/LogoMark.svelte'

	type Props = {
		/** Big headline on the left, one entry per line; the last line is highlighted. */
		headline: string[]
		footnote?: string
		children: Snippet
	}

	let { headline, footnote, children }: Props = $props()

	const stats = $derived(
		page.data.bankStats as { categories: number; questions: number } | undefined
	)
	const defaultFootnote = $derived(
		stats
			? `${stats.categories} categories · ${formatQuestionCount(stats.questions)} questions · live scoring`
			: 'Live trivia for groups · live scoring'
	)

	const plainLines = $derived(headline.slice(0, -1))
	const accentLine = $derived(headline.at(-1) ?? '')
</script>

<div class="authShell">
	<section class="authStage">
		<a class="wordmark" href={resolve('/')}><LogoMark />Trivia<span>Battle</span></a>
		<div class="layoutStack" style="gap: 1.5rem">
			<div class="bulbs" aria-hidden="true">
				<span></span><span></span><span></span><span></span><span></span><span></span><span></span>
			</div>
			<p class="display">
				{#each plainLines as line, index (index)}{line}<br />{/each}<span class="accent"
					>{accentLine}</span
				>
			</p>
		</div>
		<p class="muted">{footnote ?? defaultFootnote}</p>
	</section>

	<section class="authPanel">
		{@render children()}
	</section>
</div>
