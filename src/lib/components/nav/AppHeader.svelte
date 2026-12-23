<script lang="ts">
	import { page } from '$app/state'
	import { resolve } from '$app/paths'
	import { goto, invalidateAll } from '$app/navigation'
	import { authClient } from '$lib/auth-client'
	import LogoMark from '$lib/components/LogoMark.svelte'
	import MobileMenu from './MobileMenu.svelte'
	import ThemeToggle from './ThemeToggle.svelte'

	type User = {
		name?: string | null
		email?: string | null
		image?: string | null
		role?: string | null
		emailVerified: boolean
	}

	let { user }: { user: User } = $props()
	let isSigningOut = $state(false)

	const navItems = $derived([
		{ href: '/dashboard' as const, label: 'Dashboard' },
		{ href: '/orgs' as const, label: 'Groups' },
		...(user.role === 'admin' && user.emailVerified
			? [{ href: '/admin' as const, label: 'Admin' }]
			: []),
		{ href: '/contact' as const, label: 'Contact' }
	])

	const displayName = $derived(user.name ?? user.email ?? 'Player')
	const initials = $derived(
		displayName
			.split(/[\s@.]+/)
			.filter(Boolean)
			.slice(0, 2)
			.map((part: string) => part[0]?.toUpperCase() ?? '')
			.join('')
	)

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
</script>

{#snippet links()}
	{#each navItems as item (item.href)}
		<a
			class:active={isActive(item.href)}
			aria-current={isActive(item.href) ? 'page' : undefined}
			href={resolve(item.href)}>{item.label}</a
		>
	{/each}
{/snippet}

<header class="appHeader">
	<div class="appHeaderInner">
		<a class="wordmark" href={resolve('/dashboard')}>
			<LogoMark />
			Trivia<span>Battle</span>
		</a>

		<nav class="appNav" aria-label="Primary navigation">{@render links()}</nav>

		<div class="appHeaderActions">
			<ThemeToggle />
			<a
				class="userBadge"
				href={resolve('/profile')}
				aria-current={isActive('/profile') ? 'page' : undefined}
				title="Your profile"
			>
				{#if user.image}
					<img class="avatar" src={user.image} alt="" width="40" height="40" />
				{:else}
					<span class="avatar" aria-hidden="true">{initials}</span>
				{/if}
				<span class="userName">{displayName}</span>
			</a>
			<button
				class="iconButton signOut"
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
			<MobileMenu>
				{@render links()}
				<a href={resolve('/profile')}>Your profile</a>
				<button type="button" onclick={signOut} disabled={isSigningOut}>Sign out</button>
			</MobileMenu>
		</div>
	</div>
</header>

<style>
	/* On phones the links and sign out live in the menu. */
	@media (max-width: 760px) {
		.appNav,
		.userName,
		.signOut {
			display: none;
		}

		.appHeaderActions {
			margin-left: auto;
		}
	}
</style>
