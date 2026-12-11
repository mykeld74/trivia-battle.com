<script lang="ts">
	import DetailsSection from '$lib/components/profile/DetailsSection.svelte'
	import EmailSection from '$lib/components/profile/EmailSection.svelte'
	import LinkedAccounts from '$lib/components/profile/LinkedAccounts.svelte'
	import PasskeySection from '$lib/components/profile/PasskeySection.svelte'
	import PasswordSection from '$lib/components/profile/PasswordSection.svelte'
	import PhotoSection from '$lib/components/profile/PhotoSection.svelte'

	let { data } = $props()

	const user = $derived(data.user)
	const initials = $derived(
		(user.name || user.email)
			.split(/[\s@.]+/)
			.filter(Boolean)
			.slice(0, 2)
			.map((part: string) => part[0]?.toUpperCase() ?? '')
			.join('')
	)
	// Ways to get in besides one being removed: each linked account plus any passkeys.
	const waysIn = $derived(data.providers.length + (data.passkeys.length > 0 ? 1 : 0))
</script>

<svelte:head>
	<title>Your profile · Trivia Battle</title>
	<meta
		name="description"
		content="Update your name, photo, email, password, and the ways you sign in."
	/>
</svelte:head>

<section class="page">
	<header class="pageHeader">
		<div>
			<p class="eyebrow eyebrowAccent">Account</p>
			<h1 class="display title">Your profile</h1>
		</div>
	</header>

	<PhotoSection image={user.image} {initials} canUpload={data.canUploadPhoto} />

	<div class="columns">
		<DetailsSection name={user.name} phone={user.phone} />
		<EmailSection email={user.email} verified={user.emailVerified} />
		<PasswordSection email={user.email} hasPassword={data.providers.includes('credential')} />
		<PasskeySection passkeys={data.passkeys} />
		<LinkedAccounts
			providers={data.providers}
			available={data.socialProviders}
			otherWaysIn={waysIn}
		/>
	</div>
</section>

<style>
	.columns {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
		gap: 1rem;
		align-items: start;
	}
</style>
