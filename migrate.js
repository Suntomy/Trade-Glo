import 'dotenv/config';
import fs from 'node:fs/promises';
import pg from 'pg';
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
try{const sql=await fs.readFile(new URL('../db/schema.sql',import.meta.url),'utf8');await pool.query(sql);console.log('Schema applied.');}
finally{await pool.end();}
