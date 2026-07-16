const { S3Client, PutObjectCommand } = require("@aws-sdk/client-s3");

const webpBuffer = Buffer.from(
  "UklGRkAAAABXRUJQVlA4WAoAAAAQAAAAAAAAAAAAQUxQSAIAAAAAAFZQOCgAAAAAABQASk0kAQAAAAAAAAAAVlA4QgAAAAAAABoALgBcAG4AdwBnAGgAaQBrAGwAbQBuAG8AcA==",
  "base64"
);

async function main() {
  const bucket = "sacachispa";
  const key = `avatars/test-bypass-${Date.now()}-${Math.random().toString(36).substring(7)}.webp`;

  const s3Client = new S3Client({
    endpoint: `https://s3.us-east-005.backblazeb2.com`,
    region: "us-east-005",
    credentials: {
      accessKeyId: "0054f349e1fe3cf0000000002",
      secretAccessKey: "K005Tv67h/PEKqxDYsMTqj9YyjfrZAw",
    },
    forcePathStyle: true,
  });

  console.log(`Uploading to bucket "${bucket}" with key "${key}"...`);
  await s3Client.send(new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: webpBuffer,
    ContentType: "image/webp",
  }));
  console.log("Upload successful!");

  const testUrl = `https://uwu.sacachispa.site/${key}`;
  console.log(`Attempting to fetch from: ${testUrl}`);
  
  const res = await fetch(testUrl);
  console.log(`Response status: ${res.status}`);
  if (res.ok) {
    console.log("SUCCESS! Fetch returned 200 OK");
  } else {
    console.log("Failed! Status: " + res.status);
  }
  process.exit(0);
}

main().catch(err => {
  console.error("Error:", err);
  process.exit(1);
});
