import { NextResponse } from "next/server"
import { PutObjectCommand } from "@aws-sdk/client-s3"
import sharp from "sharp"
import { s3Client, B2_BUCKET } from "@/lib/s3"
import { requireAdmin, requireAuth, handleError, ApiError } from "@/lib/api-helpers"
import { v4 as uuidv4 } from "uuid"

export const runtime = "nodejs"
// Allow large image uploads (up to 30 MB per image)
export const maxDuration = 60

/**
 * Determine WebP quality based on upload folder.
 * Covers and banners → 90 (high quality for artwork).
 * Chapter pages → 88 (still excellent, slightly more compression).
 * PNG inputs use lossless WebP to avoid any visible degradation.
 */
function getWebpOptions(folder: string, isLosslessSource: boolean): sharp.WebpOptions {
  const isChapterPage = folder.startsWith("chapters/")
  if (isLosslessSource) return { lossless: true }
  return { quality: isChapterPage ? 100 : 100, effort: 6 }
}

export async function POST(req: Request) {
  try {
    const formData = await req.formData()
    const file = formData.get("file") as File | null
    const folder = formData.get("folder") as string | null

    if (!file) throw new ApiError(400, "No file provided")
    if (!folder) throw new ApiError(400, "No folder specified")
    if (!file.type.startsWith("image/")) throw new ApiError(400, "Only image files are allowed")

    // Auth validation based on destination folder
    const isProfileUpload = folder === "avatars" || folder === "banners"
    if (isProfileUpload) {
      requireAuth(req) // any logged-in user can upload avatars/banners
      if (file.size > 5 * 1024 * 1024) throw new ApiError(400, "Profile photos must be smaller than 5 MB")
    } else {
      await requireAdmin(req) // admin required for chapters, series covers, global banners, etc.
    }

    const inputBuffer = Buffer.from(await file.arrayBuffer())
    const disableOptimization = process.env.DISABLE_IMAGE_OPTIMIZATION === "true"

    let outputBuffer: Buffer
    let contentType: string
    let key: string

    if (disableOptimization) {
      outputBuffer = inputBuffer
      contentType = file.type
      
      let ext = "png"
      const nameParts = file.name.split(".")
      if (nameParts.length > 1) {
        ext = nameParts.pop()!.toLowerCase()
      } else {
        if (file.type === "image/jpeg" || file.type === "image/jpg") ext = "jpg"
        else if (file.type === "image/gif") ext = "gif"
        else if (file.type === "image/webp") ext = "webp"
      }
      
      key = `${folder}/${uuidv4()}.${ext}`
    } else {
      // Convert to WebP via sharp, regardless of input format
      const isLossless = file.type === "image/png"
      const webpOptions = getWebpOptions(folder, isLossless)
      
      let sharpInstance = sharp(inputBuffer).rotate() // auto-orient via EXIF
      
      // Resize profile photos appropriately to save bandwidth
      if (folder === "avatars") {
        sharpInstance = sharpInstance.resize({ width: 300, height: 300, fit: "cover" })
      } else if (folder === "banners") {
        sharpInstance = sharpInstance.resize({ width: 1200, height: 400, fit: "cover" })
      }

      outputBuffer = await sharpInstance
        .webp(webpOptions)
        .toBuffer()

      contentType = "image/webp"
      key = `${folder}/${uuidv4()}.webp`
    }

    await s3Client.send(
      new PutObjectCommand({
        Bucket: B2_BUCKET,
        Key: key,
        Body: outputBuffer,
        ContentType: contentType,
        ContentLength: outputBuffer.byteLength,
      })
    )

    const publicUrl = `${process.env.NEXT_PUBLIC_CDN_URL}/${key}`

    return NextResponse.json({ publicUrl, key })
  } catch (err) {
    return handleError(err)
  }
}
