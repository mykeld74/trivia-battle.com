<script lang="ts">
	import '$lib/css/styles.css'
	import favicon from '$lib/assets/favicon.svg'
	import EmailConfirmedModal from '$lib/components/auth/EmailConfirmedModal.svelte'

	let { children } = $props()
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
	<link
		href="https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@700;800;900&family=Instrument+Sans:wght@400;500;600;700&display=swap"
		rel="stylesheet"
	/>
</svelte:head>

<div class="pageBackdrop" aria-hidden="true"></div>
<div class="pageContent">
	{@render children()}
</div>

<EmailConfirmedModal />
