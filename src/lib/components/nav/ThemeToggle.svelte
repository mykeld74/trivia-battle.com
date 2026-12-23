<script lang="ts">
	import { onMount } from 'svelte'

	let theme = $state<'light' | 'dark'>('dark')

	function apply() {
		document.documentElement.dataset.theme = theme
		document.documentElement.style.colorScheme = theme
	}

	onMount(() => {
		const storedTheme = localStorage.getItem('theme')
		if (storedTheme === 'light' || storedTheme === 'dark') {
			theme = storedTheme
		} else {
			theme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
		}
		apply()
	})

	function toggleTheme() {
		theme = theme === 'dark' ? 'light' : 'dark'
		apply()
		localStorage.setItem('theme', theme)
		document.cookie = `theme=${theme}; Path=/; Max-Age=31536000; SameSite=Lax`
	}
</script>

<button
	class="iconButton"
	type="button"
	onclick={toggleTheme}
	aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
	title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
>
	{#if theme === 'dark'}
		<svg viewBox="0 0 24 24" aria-hidden="true">
			<circle cx="12" cy="12" r="4"></circle>
			<path
				d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"
			></path>
		</svg>
	{:else}
		<svg viewBox="0 0 24 24" aria-hidden="true">
			<path d="M20.8 14.6A8.9 8.9 0 1 1 9.4 3.2a7.5 7.5 0 1 0 11.4 11.4Z"></path>
		</svg>
	{/if}
</button>
