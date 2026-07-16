import { S3Client, PutObjectCommand, DeleteObjectsCommand, ListObjectsV2Command } from "@aws-sdk/client-s3"
import { getSignedUrl } from "@aws-sdk/s3-request-presigner"
import { v4 as uuidv4 } from "uuid"

if (!process.env.B2_ENDPOINT || !process.env.B2_REGION || !process.env.B2_KEY_ID || !process.env.B2_APP_KEY) {
  console.warn("Backblaze B2 environment variables are not fully configured.")
}

export const s3Client = new S3Client({
  endpoint: `https://${process.env.B2_ENDPOINT}`,
  region: process.env.B2_REGION || "us-east-005",
  credentials: {
    accessKeyId: process.env.B2_KEY_ID || "",
    secretAccessKey: process.env.B2_APP_KEY || "",
  },
  // Backblaze B2 requires Virtual Hosted-Style requests to be disabled for some endpoints or configured appropriately
  forcePathStyle: true, 
})

export const B2_BUCKET = process.env.B2_BUCKET_NAME || ""

/**
 * Generates a presigned URL to upload a file directly to Backblaze.
 * @param folder e.g., "covers", "banners", or "chapters/{seriesId}/{chapterNum}"
 * @param contentType e.g., "image/jpeg"
 * @returns { url, key }
 */
export async function createPresignedUploadUrl(folder: string, contentType: string) {
  const extension = contentType.split("/")[1] || "bin"
  const fileName = `${uuidv4()}.${extension}`
  const key = `${folder}/${fileName}`

  const command = new PutObjectCommand({
    Bucket: B2_BUCKET,
    Key: key,
    ContentType: contentType,
  })

  const url = await getSignedUrl(s3Client, command, { expiresIn: 3600 })
  return { url, key, publicUrl: `https://${process.env.B2_BUCKET_NAME}.${process.env.B2_ENDPOINT}/${key}` }
}

/**
 * Deletes a list of specific S3 keys from the bucket.
 */
export async function deleteS3Objects(keys: string[]): Promise<void> {
  if (keys.length === 0) return
  // B2 batch delete supports up to 1000 objects at a time
  const chunks: string[][] = []
  for (let i = 0; i < keys.length; i += 1000) {
    chunks.push(keys.slice(i, i + 1000))
  }
  for (const chunk of chunks) {
    await s3Client.send(
      new DeleteObjectsCommand({
        Bucket: B2_BUCKET,
        Delete: { Objects: chunk.map((k) => ({ Key: k })), Quiet: true },
      })
    )
  }
}

/**
 * Lists and deletes ALL objects under a given folder prefix (recursive).
 */
export async function deleteS3Folder(prefix: string): Promise<void> {
  let continuationToken: string | undefined
  do {
    const res = await s3Client.send(
      new ListObjectsV2Command({
        Bucket: B2_BUCKET,
        Prefix: prefix.endsWith("/") ? prefix : `${prefix}/`,
        ContinuationToken: continuationToken,
      })
    )
    const keys = (res.Contents ?? []).map((o) => o.Key!).filter(Boolean)
    await deleteS3Objects(keys)
    continuationToken = res.IsTruncated ? res.NextContinuationToken : undefined
  } while (continuationToken)
}
