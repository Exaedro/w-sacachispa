const { S3Client, PutObjectCommand } = require("@aws-sdk/client-s3");

// 1-pixel transparent webp
const webpBuffer = Buffer.from(
  "UklGRkAAAABXRUJQVlA4WAoAAAAQAAAAAAAAAAAAQUxQSAIAAAAAAFZQOCgAAAAAABQASk0kAQAAAAAAAAAAVlA4QgAAAAAAABoALgBcAG4AdwBnAGgAaQBrAGwAbQBuAG8AcA==",
  "base64"
);

async function testBucket(bucket, accessKeyId, secretAccessKey, key) {
  const s3Client = new S3Client({
    endpoint: `https://s3.us-east-005.backblazeb2.com`,
    region: "us-east-005",
    credentials: { accessKeyId, secretAccessKey },
    forcePathStyle: true,
  });

  console.log(`\n--- Testing bucket: ${bucket} ---`);
  try {
    await s3Client.send(new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: webpBuffer,
      ContentType: "image/webp",
    }));
    console.log(`Uploaded webp successfully to ${bucket}`);

    const testUrl = `https://uwu.sacachispa.site/${key}`;
    console.log(`Fetching from: ${testUrl}`);
    const res = await fetch(testUrl);
    console.log(`Response status: ${res.status}`);
    if (res.ok) {
      console.log("SUCCESS! Fetch returned 200 OK");
      return true;
    }
  } catch (err) {
    console.error(`Error for bucket ${bucket}:`, err.message);
  }
  return false;
}

async function main() {
  const key = `avatars/test-connection-${Date.now()}.webp`;

  // Test local bucket
  await testBucket(
    "sacachispa-local",
    "0054f349e1fe3cf0000000003",
    "K0055Ro2X6OZTTUcHqU4zthM2ie2SfI",
    key
  );

  // Test prod bucket
  await testBucket(
    "sacachispa",
    "0054f349e1fe3cf0000000002",
    "K005Tv67h/PEKqxDYsMTqj9YyjfrZAw",
    key
  );

  process.exit(0);
}

main();
