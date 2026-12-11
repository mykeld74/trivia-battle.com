const TYPES: Record<string, string> = {
	'image/webp': 'webp',
	'image/jpeg': 'jpg',
	'image/png': 'png'
}
// The browser sends a 320 px square (about 20–40 KB), so anything near this is not from our page.
const MAX_BYTES = 512 * 1024
const PREFIX = '/avatars/'

/** Stores a new picture and returns its URL path. The browser has already resized it. */
export async function storeAvatar(bucket: R2Bucket, userId: string, file: File): Promise<string> {
	const extension = TYPES[file.type]
	if (!extension) throw new Error('Use a JPEG, PNG or WebP image.')
	if (file.size > MAX_BYTES) throw new Error('That picture is too big.')
	const key = `${userId}/${crypto.randomUUID()}.${extension}`
	await bucket.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: file.type } })
	return `${PREFIX}${key}`
}

/** Deletes a picture this site stored; leaves Google profile pictures alone. */
export async function deleteAvatar(
	bucket: R2Bucket,
	userId: string,
	url: string | null | undefined
) {
	if (!url?.startsWith(`${PREFIX}${userId}/`)) return
	await bucket.delete(url.slice(PREFIX.length))
}
