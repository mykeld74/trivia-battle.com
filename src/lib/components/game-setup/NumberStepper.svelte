<script lang="ts">
	type Props = {
		label: string
		name: string
		min: number
		max: number
		value: number
		suffix?: string
		hint?: string
	}

	let { label, name, min, max, value = $bindable(), suffix = '', hint }: Props = $props()

	const id = $derived(`stepper-${name}`)

	$effect(() => {
		const next = Math.min(max, Math.max(min, value))
		if (next !== value) value = next
	})

	function change(by: number) {
		value = Math.min(max, Math.max(min, value + by))
	}
</script>

<div class="stepper">
	<label for={id}>{label}</label>
	<div class="control">
		<button
			type="button"
			aria-label={`Fewer ${label.toLowerCase()}`}
			disabled={value <= min}
			onclick={() => change(-1)}
		>
			−
		</button>
		<span class="value">
			<input {id} {name} type="number" {min} {max} bind:value required />
			{#if suffix}<span class="suffix">{suffix}</span>{/if}
		</span>
		<button
			type="button"
			aria-label={`More ${label.toLowerCase()}`}
			disabled={value >= max}
			onclick={() => change(1)}
		>
			+
		</button>
	</div>
	{#if hint}<p class="muted hint">{hint}</p>{/if}
</div>

<style>
	.stepper {
		display: grid;
		gap: 0.5rem;
	}

	label {
		font-size: 0.8125rem;
		font-weight: 700;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--muted);
	}

	.control {
		display: grid;
		grid-template-columns: 44px 1fr 44px;
		align-items: center;
		gap: 0.5rem;
	}

	button {
		padding: 0;
		font-size: 1.4rem;
	}

	.value {
		display: flex;
		align-items: baseline;
		justify-content: center;
		gap: 0.3rem;
	}

	input {
		width: 3.2ch;
		padding: 0;
		border: 0;
		background: transparent;
		text-align: center;
		font-family: var(--fontDisplay);
		font-size: 2.5rem;
		font-weight: 900;
		appearance: textfield;
		-moz-appearance: textfield;
	}

	input::-webkit-outer-spin-button,
	input::-webkit-inner-spin-button {
		appearance: none;
		margin: 0;
	}

	.suffix {
		color: var(--muted);
		font-weight: 700;
	}

	.hint {
		font-size: 0.85rem;
	}
</style>
