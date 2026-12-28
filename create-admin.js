import 'dotenv/config';
import bcrypt from 'bcryptjs';
import pg from 'pg';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
const rl=readline.createInterface({input,output});
const email=(await rl.question('Admin email: ')).trim().toLowerCase();
const fullName=(await rl.question('Admin full name: ')).trim();
const password=await rl.question('Temporary password (12+ chars): ');
rl.close();
if(password.length<12)throw new Error('Password must be at least 12 characters');
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
try{
 const hash=await bcrypt.hash(password,12);
 await pool.query(`INSERT INTO users(email,password_hash,full_name,role,account_status,email_verified_at,kyc_status)
 VALUES($1,$2,$3,'admin','active',now(),'verified')`,[email,hash,fullName]);
 console.log('Admin created. Configure MFA/SSO and rotate credentials before production.');
}finally{await pool.end();}
