<script lang="ts">
	import LegalLinks from '$lib/components/legal/LegalLinks.svelte'
	import { page } from '$app/state'
	import { resolve } from '$app/paths'
	import { onMount } from 'svelte'
	import { authClient } from '$lib/auth-client'
	import { goto, invalidateAll } from '$app/navigation'
	import LogoMark from '$lib/components/LogoMark.svelte'
	import GameInvitePrompt from '$lib/components/game/GameInvitePrompt.svelte'
	import { gameAlerts } from '$lib/game-alerts.svelte'
	import { unlockSounds } from '$lib/game-sounds'

	let { children, data } = $props()
	let isSigningOut = $state(false)
	let theme = $state<'light' | 'dark'>('dark')

	type NavHref = '/dashboard' | '/orgs' | '/admin'

	const navItems: Array<{ href: NavHref; label: string }> = $derived([
		{ href: '/dashboard', label: 'Dashboard' },
		{ href: '/orgs', label: 'Groups' },
		...(data.user.role === 'admin' && data.user.emailVerified
			? [{ href: '/admin' as const, label: 'Admin' }]
			: [])
	])

	const displayName = $derived(data.user.name ?? data.user.email ?? 'Player')
	const initials = $derived(
		displayName
			.split(/[\s@.]+/)
			.filter(Boolean)
			.slice(0, 2)
			.map((part: string) => part[0]?.toUpperCase() ?? '')
			.join('')
	)

	onMount(() => {
		const storedTheme = localStorage.getItem('theme')
		if (storedTheme === 'light' || storedTheme === 'dark') {
			theme = storedTheme
		} else {
			theme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
		}
		document.documentElement.dataset.theme = theme
		document.documentElement.style.colorScheme = theme
		return gameAlerts.start()
	})

	async function signOut() {
		if (isSigningOut) return
		isSigningOut = true
		await authClient.signOut()
		await invalidateAll()
		await goto(resolve('/login'))
		isSigningOut = false
	}

	function isActive(href: string): boolean {
		if (href === '/dashboard') return page.url.pathname === '/dashboard'
		return page.url.pathname.startsWith(href)
	}

	function toggleTheme() {
		theme = theme === 'dark' ? 'light' : 'dark'
		document.documentElement.dataset.theme = theme
		document.documentElement.style.colorScheme = theme
		localStorage.setItem('theme', theme)
		document.cookie = `theme=${theme}; Path=/; Max-Age=31536000; SameSite=Lax`
	}
</script>

<!-- Browsers only play sound after a tap or key press, so ready it on the first one. -->
<svelte:window onpointerdown={unlockSounds} onkeydown={unlockSounds} />

<div class="appShell">
	<header class="appHeader">
		<div class="appHeaderInner">
			<a class="wordmark" href={resolve('/dashboard')}>
				<LogoMark />
				Trivia<span>Battle</span>
			</a>

			<nav class="appNav" aria-label="Primary navigation">
				{#each navItems as item (item.href)}
					<a
						class:active={isActive(item.href)}
						aria-current={isActive(item.href) ? 'page' : undefined}
						href={resolve(item.href)}>{item.label}</a
					>
				{/each}
			</nav>

			<div class="appHeaderActions">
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
				<a
					class="userBadge"
					href={resolve('/profile')}
					aria-current={isActive('/profile') ? 'page' : undefined}
					title="Your profile"
				>
					{#if data.user.image}
						<img class="avatar" src={data.user.image} alt="" width="40" height="40" />
					{:else}
						<span class="avatar" aria-hidden="true">{initials}</span>
					{/if}
					<span class="userName">{displayName}</span>
				</a>
				<button
					class="iconButton"
					type="button"
					onclick={signOut}
					disabled={isSigningOut}
					aria-label="Sign out"
					title="Sign out"
				>
					<svg viewBox="0 0 24 24" aria-hidden="true">
						<path d="M9 3.5H5.8A2.3 2.3 0 0 0 3.5 5.8v12.4a2.3 2.3 0 0 0 2.3 2.3H9"></path>
						<path d="M14 7.5 19 12l-5 4.5"></path>
						<path d="M10 12h9"></path>
					</svg>
				</button>
			</div>
		</div>
	</header>

	<main class="appMain">
		{@render children()}
		<GameInvitePrompt />
	</main>

	<footer class="appFooter">
		<div class="appFooterInner"><LegalLinks /></div>
	</footer>
</div>

<style>
	.appFooter {
		border-top: 1px solid var(--line);
	}

	/* lines up with the header's content width */
	.appFooterInner {
		max-width: 1280px;
		margin-inline: auto;
		padding: 1.25rem 2rem 1.75rem;
	}

	@media (max-width: 760px) {
		.appFooterInner {
			padding-inline: 1.25rem;
		}
	}

	@media (max-width: 760px) {
		.userName {
			display: none;
		}
	}
</style>
