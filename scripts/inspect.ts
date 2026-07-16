import { sql } from "../lib/db"

async function run() {
  const columns = await sql`
    SELECT column_name, data_type 
    FROM information_schema.columns 
    WHERE table_name = 'users'
  `
  console.log(JSON.stringify(columns, null, 2))
  process.exit(0)
}

run()
