<script lang="ts">
	import { page } from '$app/state';
	import { browser } from '$app/environment';
	import { resolve } from '$app/paths';
	import { onMount } from 'svelte';
	import { authClient } from '$lib/auth-client';
	import { goto, invalidateAll } from '$app/navigation';
import appLogo from '$lib/assets/logo.svg';

	let { children, data } = $props();
	let isSigningOut = $state(false);
	let sidebarCollapsed = $state(false);
	let theme = $state<'light' | 'dark'>('light');

	type NavHref = '/dashboard' | '/orgs' | '/question-preview';

	const navItems: Array<{ href: NavHref; label: string; icon: string }> = [
		{
			href: '/dashboard',
			label: 'Dashboard',
			icon: 'dashboard'
		},
		{
			href: '/orgs',
			label: 'Organizations',
			icon: 'organizations'
		},
		{
			href: '/question-preview',
			label: 'Question Preview',
			icon: 'preview'
		}
	];

	onMount(() => {
		const storedTheme = localStorage.getItem('theme');
		const storedSidebarState = localStorage.getItem('appSidebarCollapsed');

		if (storedSidebarState === 'true' || storedSidebarState === 'false') {
			sidebarCollapsed = storedSidebarState === 'true';
		}

		if (storedTheme === 'light' || storedTheme === 'dark') {
			theme = storedTheme;
		} else {
			const currentTheme = document.documentElement.dataset.theme;
			theme = currentTheme === 'dark' ? 'dark' : 'light';
		}

		document.documentElement.dataset.theme = theme;
		document.documentElement.style.colorScheme = theme;
	});

	async function signOut() {
		if (isSigningOut) return;
		isSigningOut = true;
		await authClient.signOut();
		await invalidateAll();
		await goto(resolve('/login'));
		isSigningOut = false;
	}

	function isActive(href: string): boolean {
		if (href === '/dashboard') {
			return page.url.pathname === '/dashboard';
		}
		return page.url.pathname.startsWith(href);
	}

	function toggleTheme() {
		theme = theme === 'dark' ? 'light' : 'dark';
		document.documentElement.dataset.theme = theme;
		document.documentElement.style.colorScheme = theme;
		localStorage.setItem('theme', theme);
		document.cookie = `theme=${theme}; Path=/; Max-Age=31536000; SameSite=Lax`;
	}

	function toggleSidebar() {
		sidebarCollapsed = !sidebarCollapsed;
		if (browser) {
			localStorage.setItem('appSidebarCollapsed', String(sidebarCollapsed));
		}
	}
</script>

<svelte:head>
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
	<link
		href="https://fonts.googleapis.com/css2?family=Open+Sans:wght@300..800&display=swap"
		rel="stylesheet"
	/>
</svelte:head>

<div class:sidebarCollapsed class="appShell">
	<aside class="appSidebar">
		<div class="sidebarTop">
			<div class="brand">
				<img class="brandLogo" src={appLogo} alt="Trivia Admin" />
			</div>
			<button
				class="sidebarToggle"
				type="button"
				onclick={toggleSidebar}
				aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
				title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
			>
				<svg viewBox="0 0 24 24" aria-hidden="true">
					<path d={sidebarCollapsed ? 'M9 6l6 6-6 6' : 'M15 6l-6 6 6 6'}></path>
				</svg>
			</button>
		</div>

		<nav class="sidebarNav" aria-label="Primary navigation">
			{#each navItems as item (item.href)}
				<a class:active={isActive(item.href)} href={resolve(item.href)}>
					<span class="navIcon" aria-hidden="true">
						{#if item.icon === 'dashboard'}
							<svg viewBox="0 0 24 24" aria-hidden="true">
								<rect x="3" y="3" width="8" height="8" rx="1.5"></rect>
								<rect x="13" y="3" width="8" height="5" rx="1.5"></rect>
								<rect x="13" y="10" width="8" height="11" rx="1.5"></rect>
								<rect x="3" y="13" width="8" height="8" rx="1.5"></rect>
							</svg>
						{:else}
							<svg viewBox="0 0 24 24" aria-hidden="true">
								<circle cx="9" cy="8" r="3"></circle>
								<circle cx="17" cy="9" r="2.5"></circle>
								<path d="M4.5 18.5C4.8 15.9 6.9 14 9.5 14H10.4C13 14 15.1 15.9 15.4 18.5"></path>
								<path d="M14 18.5C14.2 16.9 15.6 15.7 17.2 15.7H17.8C19.4 15.7 20.8 16.9 21 18.5"
								></path>
							</svg>
						{/if}
					</span>
					<span class="navLabel">{item.label}</span>
				</a>
			{/each}
		</nav>

		<div class="sidebarBottom">
			<div class="userMeta">
				<p class="userInfo">{data.user.name ?? data.user.email}</p>
				<p class="userRole">Player</p>
			</div>
			<button class="buttonGhost sidebarThemeToggle" type="button" onclick={toggleTheme}>
				<span class="navIcon" aria-hidden="true">
					{#if theme === 'dark'}
						<svg viewBox="0 0 24 24">
							<circle cx="12" cy="12" r="4"></circle>
							<path
								d="M12 2.5v3M12 18.5v3M4.9 4.9l2.2 2.2M16.9 16.9l2.2 2.2M2.5 12h3M18.5 12h3M4.9 19.1l2.2-2.2M16.9 7.1l2.2-2.2"
							></path>
						</svg>
					{:else}
						<svg viewBox="0 0 24 24">
							<path d="M20.8 14.6A8.9 8.9 0 1 1 9.4 3.2a7.5 7.5 0 1 0 11.4 11.4Z"></path>
						</svg>
					{/if}
				</span>
				<span class="navLabel">{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
			</button>
			<button
				class="buttonGhost sidebarSignOut"
				type="button"
				onclick={signOut}
				disabled={isSigningOut}
			>
				<span class="navIcon" aria-hidden="true">
					<svg viewBox="0 0 24 24">
						<path d="M9 3.5H5.8A2.3 2.3 0 0 0 3.5 5.8v12.4a2.3 2.3 0 0 0 2.3 2.3H9"></path>
						<path d="M14 7.5 19 12l-5 4.5"></path>
						<path d="M10 12h9"></path>
					</svg>
				</span>
				<span class="navLabel">{isSigningOut ? 'Signing out...' : 'Sign out'}</span>
			</button>
		</div>
	</aside>

	<main class="appMain">
		<div class="appMainInner">
			{@render children()}
		</div>
	</main>
</div>
