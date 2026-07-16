import { NextResponse } from "next/server"
import { PutObjectCommand } from "@aws-sdk/client-s3"
import sharp from "sharp"
import { s3Client, B2_BUCKET } from "@/lib/s3"
import { requireAuth, handleError, ApiError } from "@/lib/api-helpers"
import { v4 as uuidv4 } from "uuid"

export const runtime = "nodejs"
export const maxDuration = 30

export async function POST(req: Request) {
  try {
    requireAuth(req) // any logged-in user

    const formData = await req.formData()
    const file = formData.get("file") as File | null

    if (!file) throw new ApiError(400, "No file provided")
    if (!file.type.startsWith("image/")) throw new ApiError(400, "Only image files are allowed")
    if (file.size > 10 * 1024 * 1024) throw new ApiError(400, "Max file size is 10 MB")

    const inputBuffer = Buffer.from(await file.arrayBuffer())
    const isLossless = file.type === "image/png"

    const outputBuffer = await sharp(inputBuffer)
      .rotate()
      .resize({ width: 1200, withoutEnlargement: true })
      .webp(isLossless ? { lossless: true } : { quality: 85, effort: 4 })
      .toBuffer()

    const key = `comments/${uuidv4()}.webp`

    await s3Client.send(
      new PutObjectCommand({
        Bucket: B2_BUCKET,
        Key: key,
        Body: outputBuffer,
        ContentType: "image/webp",
        ContentLength: outputBuffer.byteLength,
      })
    )

    const publicUrl = `${process.env.NEXT_PUBLIC_CDN_URL}/${key}`
    return NextResponse.json({ publicUrl, key })
  } catch (err) {
    return handleError(err)
  }
}
