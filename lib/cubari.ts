/**
 * Cubari renders manga readers directly from an ImageChest gallery.
 * Format: https://cubari.moe/read/imgchest/<galleryId>/
 *
 * This platform only stores metadata + the ImageChest gallery id, and
 * generates the Cubari reader link on demand. No images are hosted here.
 */
export function buildCubariUrl(galleryId: string): string {
  const clean = galleryId.trim().replace(/^https?:\/\/.*imgchest[^/]*\/p\//i, "")
  return `https://cubari.moe/read/imgchest/${encodeURIComponent(clean)}/`
}

/**
 * Accepts either a raw ImageChest gallery id or a full ImageChest URL
 * (https://imgchest.com/p/<id>) and returns just the id.
 */
export function normalizeGalleryId(input: string): string {
  const trimmed = input.trim()
  const match = trimmed.match(/imgchest\.com\/p\/([a-z0-9]+)/i)
  if (match) return match[1]
  return trimmed
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
}
