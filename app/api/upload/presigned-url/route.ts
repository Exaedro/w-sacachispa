import { NextResponse } from "next/server"
import { createPresignedUploadUrl } from "@/lib/s3"
import { requireAdmin, handleError, ApiError } from "@/lib/api-helpers"

export async function POST(req: Request) {
  try {
    await requireAdmin(req)
    const body = await req.json()
    const { folder, contentType } = body

    if (!folder || !contentType) {
      throw new ApiError(400, "Missing 'folder' or 'contentType'")
    }

    if (!contentType.startsWith("image/")) {
      throw new ApiError(400, "Only image uploads are allowed")
    }

    const { url, key, publicUrl } = await createPresignedUploadUrl(folder, contentType)

    return NextResponse.json({ url, key, publicUrl })
  } catch (err) {
    return handleError(err)
  }
}
