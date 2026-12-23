/**
 * Published scoreboard pictures, kept in the R2 bucket. The keys have three segments, so the
 * /avatars route (two segments, cached for a year) can never serve one.
 */
const MAX_BYTES = 512 * 1024
/** Oldest links are dropped past this, which keeps each group's storage small and free. */
export const MAX_PER_GROUP = 20

const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10]

/** Only a PNG of exactly the size our page draws is accepted. */
export function isScoreImage(bytes: ArrayBuffer): boolean {
	if (bytes.byteLength < 24 || bytes.byteLength > MAX_BYTES) return false
	const view = new DataView(bytes)
	return (
		PNG_SIGNATURE.every((value, index) => view.getUint8(index) === value) &&
		view.getUint32(16) === 1200 &&
		view.getUint32(20) === 630
	)
}

export function snapshotKey(orgId: string, id: string): string | null {
	if (!/^[\w-]+$/.test(orgId) || !/^[\w-]+$/.test(id)) return null
	return `scores/${orgId}/${id}.png`
}

/** Removes every shared scoreboard of a group that is being deleted. */
export async function deleteGroupSnapshots(bucket: R2Bucket, orgId: string): Promise<void> {
	const { objects } = await bucket.list({ prefix: `scores/${orgId}/` })
	if (objects.length) await bucket.delete(objects.map((object) => object.key))
}

export async function storeSnapshot(
	bucket: R2Bucket,
	orgId: string,
	image: ArrayBuffer,
	details: { title: string; userId: string }
): Promise<string> {
	const id = crypto.randomUUID()
	await bucket.put(snapshotKey(orgId, id)!, image, {
		httpMetadata: { contentType: 'image/png' },
		customMetadata: details
	})

	const { objects } = await bucket.list({ prefix: `scores/${orgId}/` })
	const extra = [...objects]
		.sort((a, b) => b.uploaded.getTime() - a.uploaded.getTime())
		.slice(MAX_PER_GROUP)
	if (extra.length) await bucket.delete(extra.map((object) => object.key))
	return id
}
