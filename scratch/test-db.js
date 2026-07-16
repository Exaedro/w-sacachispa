const dotenv = require("dotenv");
dotenv.config({ path: ".env.development" });
const postgres = require("postgres");
const sql = postgres(process.env.POSTGRES_URL);

async function main() {
  const series = await sql`select id, title, cover_image_url, banner_image_url from series limit 5`;
  console.log("Series:", JSON.stringify(series, null, 2));
  process.exit(0);
}
main().catch(err => {
  console.error(err);
  process.exit(1);
});
