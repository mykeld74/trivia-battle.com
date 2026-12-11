/** Crops an image to a centered square and scales it down, returning a WebP (or JPEG) blob. */
export async function squareThumbnail(file: File, size = 320): Promise<Blob> {
	const bitmap = await createImageBitmap(file)
	const side = Math.min(bitmap.width, bitmap.height)
	const canvas = document.createElement('canvas')
	canvas.width = canvas.height = Math.min(size, side)
	const context = canvas.getContext('2d')
	if (!context) throw new Error("This browser can't resize images.")
	context.drawImage(
		bitmap,
		(bitmap.width - side) / 2,
		(bitmap.height - side) / 2,
		side,
		side,
		0,
		0,
		canvas.width,
		canvas.height
	)
	bitmap.close()
	const toBlob = (type: string) =>
		new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.85))
	// Safari can't encode WebP and quietly hands back PNG, so fall back to JPEG there.
	const webp = await toBlob('image/webp')
	const blob = webp?.type === 'image/webp' ? webp : await toBlob('image/jpeg')
	if (!blob) throw new Error("Couldn't read that picture.")
	return blob
}
