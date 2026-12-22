<script lang="ts">
	import { drawScoreImage, IMAGE_HEIGHT, IMAGE_WIDTH } from '$lib/score-image'
	import type { Scoreboard } from '$lib/share-scores'

	type Props = {
		scoreboard: Scoreboard
		/** Hands over the drawn picture and a local address for it. */
		ondraw: (image: Blob, preview: string) => void
	}

	let { scoreboard, ondraw }: Props = $props()

	let preview = $state('')
	let failed = $state(false)

	$effect(() => {
		let url = ''
		let gone = false
		drawScoreImage(scoreboard)
			.then((blob) => {
				if (gone) return
				url = preview = URL.createObjectURL(blob)
				ondraw(blob, url)
			})
			.catch(() => (failed = true))
		return () => {
			gone = true
			URL.revokeObjectURL(url)
		}
	})
</script>

{#if preview}
	<img
		src={preview}
		alt="Your scoreboard, as it will be shared"
		width={IMAGE_WIDTH}
		height={IMAGE_HEIGHT}
	/>
{:else if failed}
	<p class="status buttonDanger" role="alert">Couldn’t draw the picture.</p>
{/if}

<style>
	img {
		width: 100%;
		height: auto;
		border: 1px solid var(--line);
		border-radius: var(--radius);
	}
</style>
