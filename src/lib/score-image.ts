/** Draws a scoreboard as a 1200×630 picture (the size link previews use), in the browser. */
import { points, type BoardRow, type Scoreboard } from '$lib/share-scores'

export const IMAGE_WIDTH = 1200
export const IMAGE_HEIGHT = 630

// The dark theme's colours: the picture looks the same whichever theme the sharer uses.
const COLOR = {
	bg: '#0f0e13',
	surface: '#1f1d27',
	line: '#3a3646',
	text: '#f5efe3',
	muted: '#a39fb0',
	marquee: '#ffc83d',
	flame: '#ff5b3a',
	cyan: '#45c8f5',
	lilac: '#b69cff',
	onAccent: '#0f0e13'
}
const DISPLAY = '"Big Shoulders Display", "Arial Narrow", Impact, sans-serif'
const BODY = '"Instrument Sans", "Segoe UI", system-ui, sans-serif'
const MARGIN = 64

function fit(context: CanvasRenderingContext2D, text: string, width: number): string {
	if (context.measureText(text).width <= width) return text
	const letters = [...text]
	while (letters.length && context.measureText(`${letters.join('')}…`).width > width) letters.pop()
	return `${letters.join('').trimEnd()}…`
}

function box(context: CanvasRenderingContext2D, color: string, rect: number[], radius = 10) {
	const [x, y, width, height] = rect
	context.fillStyle = color
	context.beginPath()
	context.roundRect(x, y, width, height, radius)
	context.fill()
}

function backdrop(context: CanvasRenderingContext2D) {
	context.fillStyle = COLOR.bg
	context.fillRect(0, 0, IMAGE_WIDTH, IMAGE_HEIGHT)
	const glow = context.createRadialGradient(1040, 40, 0, 1040, 40, 620)
	glow.addColorStop(0, 'rgba(255, 200, 61, 0.22)')
	glow.addColorStop(1, 'rgba(255, 200, 61, 0)')
	context.fillStyle = glow
	context.fillRect(0, 0, IMAGE_WIDTH, IMAGE_HEIGHT)

	// Confetti, placed by a fixed sequence so the same scores always draw the same picture.
	const colors = [COLOR.marquee, COLOR.flame, COLOR.cyan, COLOR.lilac]
	for (let index = 0; index < 46; index += 1) {
		context.save()
		context.translate(780 + ((index * 137) % 390), 18 + ((index * 71) % 150))
		context.rotate(index * 0.9)
		box(context, colors[index % colors.length], [-7, -3, 14, 6], 2)
		context.restore()
	}

	// Marquee bulbs along the top edge.
	for (let x = MARGIN; x <= IMAGE_WIDTH - MARGIN; x += 40) {
		box(context, COLOR.marquee, [x - 5, 20, 10, 10], 5)
	}
}

function drawRow(context: CanvasRenderingContext2D, row: BoardRow, y: number, height: number) {
	const leader = row.rank === 1
	const width = IMAGE_WIDTH - MARGIN * 2
	box(context, leader ? COLOR.marquee : COLOR.surface, [MARGIN, y, width, height])
	const accent = row.rank === 2 ? COLOR.cyan : row.rank === 3 ? COLOR.flame : null
	if (accent) box(context, accent, [MARGIN, y, 8, height], 4)
	if (row.mine && !leader) {
		context.strokeStyle = COLOR.marquee
		context.lineWidth = 3
		context.beginPath()
		context.roundRect(MARGIN, y, width, height, 10)
		context.stroke()
	}

	const middle = y + height / 2 + 2
	const ink = leader ? COLOR.onAccent : COLOR.text
	context.textBaseline = 'middle'
	context.textAlign = 'left'
	context.fillStyle = leader ? COLOR.onAccent : (accent ?? COLOR.muted)
	context.font = `900 ${height * 0.66}px ${DISPLAY}`
	context.fillText(String(row.rank), MARGIN + 30, middle)

	context.textAlign = 'right'
	context.fillStyle = ink
	context.font = `900 ${height * 0.62}px ${DISPLAY}`
	const score = points(row.score).toUpperCase()
	context.fillText(score, MARGIN + width - 28, middle)
	const room = width - context.measureText(score).width - 170

	context.textAlign = 'left'
	context.font = `700 ${height * 0.46}px ${BODY}`
	context.fillText(fit(context, row.name, room), MARGIN + 110, middle)
}

export async function drawScoreImage({ group, caption, rows }: Scoreboard): Promise<Blob> {
	// Canvas doesn't wait for web fonts by itself.
	await Promise.all(
		[`900 80px ${DISPLAY}`, `700 30px ${BODY}`].map((font) => document.fonts.load(font))
	).catch(() => undefined)

	const canvas = document.createElement('canvas')
	canvas.width = IMAGE_WIDTH
	canvas.height = IMAGE_HEIGHT
	const context = canvas.getContext('2d')!
	backdrop(context)

	context.fillStyle = COLOR.marquee
	context.font = `700 24px ${BODY}`
	context.letterSpacing = '4px'
	context.fillText(fit(context, `TRIVIA ${caption.toUpperCase()}`, 700), MARGIN, 80)
	context.letterSpacing = '0px'
	context.fillStyle = COLOR.text
	context.font = `900 96px ${DISPLAY}`
	context.fillText(fit(context, group.toUpperCase(), 1000), MARGIN, 172)

	const gap = 10
	const top = 204
	const height = Math.min(84, (556 - top - gap * (rows.length - 1)) / rows.length)
	rows.forEach((row, index) => drawRow(context, row, top + index * (height + gap), height))

	context.textBaseline = 'alphabetic'
	context.textAlign = 'left'
	context.font = `900 34px ${DISPLAY}`
	context.fillStyle = COLOR.text
	context.fillText('TRIVIA', MARGIN, 604)
	const offset = context.measureText('TRIVIA ').width
	context.fillStyle = COLOR.marquee
	context.fillText('BATTLE', MARGIN + offset, 604)
	context.textAlign = 'right'
	context.fillStyle = COLOR.muted
	context.font = `600 22px ${BODY}`
	context.fillText('trivia-battle.com', IMAGE_WIDTH - MARGIN, 602)

	return new Promise((resolve, reject) =>
		canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No image'))), 'image/png')
	)
}
