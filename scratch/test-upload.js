const dotenv = require("dotenv");
dotenv.config({ path: ".env.development" });
const { S3Client, PutObjectCommand } = require("@aws-sdk/client-s3");

const s3Client = new S3Client({
  endpoint: `https://${process.env.B2_ENDPOINT}`,
  region: process.env.B2_REGION || "us-east-005",
  credentials: {
    accessKeyId: process.env.B2_KEY_ID || "",
    secretAccessKey: process.env.B2_APP_KEY || "",
  },
  forcePathStyle: true,
});

async function main() {
  const bucket = process.env.B2_BUCKET_NAME;
  const key = "avatars/test-connection.txt";
  const body = "hello-world-from-sacachispa-dev";
  
  console.log(`Uploading to bucket "${bucket}" with key "${key}"...`);
  await s3Client.send(new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: body,
    ContentType: "text/plain",
  }));
  console.log("Upload successful!");

  const testUrl = `https://uwu.sacachispa.site/${key}`;
  console.log(`Attempting to fetch from: ${testUrl}`);
  
  const res = await fetch(testUrl);
  if (res.ok) {
    const text = await res.text();
    console.log(`Success! Response content: "${text}"`);
  } else {
    console.log(`Failed! Status: ${res.status}`);
  }
  process.exit(0);
}

main().catch(err => {
  console.error("Error:", err);
  process.exit(1);
});
