<script lang="ts">
	import logo from '$lib/assets/logo.svg'

	type Props = {
		size?: number
	}

	let { size = 28 }: Props = $props()
</script>

<img class="logoMark" src={logo} width={size} height={size} alt="" />

<style>
	.logoMark {
		display: block;
		flex-shrink: 0;
		width: 1.35em;
		height: 1.35em;
		object-fit: contain;
	}

	:global(:root:not([data-theme='light'])) .logoMark {
		filter: invert(1);
	}
</style>
