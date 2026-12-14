/**
 * Game sounds, made with Web Audio so there are no files to download. Browsers keep audio off
 * until the person has tapped or typed, so call unlockSounds() from those events.
 */
let context: AudioContext | undefined

export function unlockSounds() {
	context ??= new AudioContext()
	if (context.state !== 'running') void context.resume()
}

type Tone = {
	frequency: number
	duration: number
	volume: number
	delay?: number
	wave?: OscillatorType
}

function tone({ frequency, duration, volume, delay = 0, wave = 'sine' }: Tone) {
	if (context?.state !== 'running') return
	const start = context.currentTime + delay
	const oscillator = context.createOscillator()
	const gain = context.createGain()
	oscillator.type = wave
	oscillator.frequency.value = frequency
	gain.gain.setValueAtTime(0.0001, start)
	gain.gain.exponentialRampToValueAtTime(volume, start + 0.01)
	gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
	oscillator.connect(gain).connect(context.destination)
	oscillator.start(start)
	oscillator.stop(start + duration)
}

/** A struck gong: overtones that don't line up, the higher ones dying away first. */
export function playGong() {
	const overtones = [1, 1.48, 2.09, 2.56, 3.39, 4.17]
	overtones.forEach((ratio, index) =>
		tone({ frequency: 130 * ratio, duration: 3.5 - index * 0.45, volume: 0.3 / (1 + index * 0.6) })
	)
}

/** A fanfare: a quick run up, a held chord, then a scatter of high sparkles. */
export function playCorrect() {
	// C5, E5, G5 in quick succession
	;[523, 659, 784].forEach((frequency, index) =>
		tone({ frequency, duration: 0.18, volume: 0.22, delay: index * 0.09, wave: 'triangle' })
	)
	// C major chord, landing on the high C
	for (const frequency of [523, 659, 784, 1047])
		tone({ frequency, duration: 1.1, volume: 0.13, delay: 0.27, wave: 'triangle' })
	;[2093, 2637, 3136, 2637, 4186].forEach((frequency, index) =>
		tone({ frequency, duration: 0.25, volume: 0.06, delay: 0.38 + index * 0.08 })
	)
}

/** A low buzzer. */
export function playWrong() {
	for (const frequency of [130, 138])
		tone({ frequency, duration: 0.6, volume: 0.15, wave: 'sawtooth' })
}
