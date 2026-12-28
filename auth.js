import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { z } from 'zod';
import { pool } from '../db.js';
import { issueAccessToken, authenticate } from '../security.js';
import { audit } from '../audit.js';
import { EmailAdapter } from '../adapters/email.js';

const router = Router();
const emailer = new EmailAdapter();
const registerSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(12).max(128),
  fullName: z.string().trim().min(2).max(160),
  dob: z.string().date().optional(),
  countryCode: z.string().length(2).optional(),
  phoneE164: z.string().regex(/^\+[1-9]\d{7,14}$/).optional()
});

router.post('/register', async (req, res, next) => {
  try {
    const input = registerSchema.parse(req.body);
    const hash = await bcrypt.hash(input.password, 12);
    const result = await pool.query(
      `INSERT INTO users(email,password_hash,full_name,date_of_birth,country_code,phone_e164)
       VALUES(lower($1),$2,$3,$4,$5,$6)
       RETURNING id,email,full_name,role,account_status,kyc_status,created_at`,
      [input.email, hash, input.fullName, input.dob || null, input.countryCode || null, input.phoneE164 || null]
    );
    const user = result.rows[0];
    await pool.query(`INSERT INTO accounts(user_id,account_type,currency,status) VALUES($1,'cash','USD','pending')`, [user.id]);
    await audit(pool, req, 'user.registered', 'user', user.id);
    res.status(201).json({ user, message: 'Registration received. Complete email and KYC verification before account activation.' });
  } catch (e) { next(e); }
});

router.post('/login', async (req, res, next) => {
  try {
    const body = z.object({ email: z.string().email(), password: z.string().min(1) }).parse(req.body);
    const result = await pool.query(`SELECT * FROM users WHERE email=lower($1)`, [body.email]);
    const user = result.rows[0];
    if (!user || !(await bcrypt.compare(body.password, user.password_hash))) return res.status(401).json({ error: 'Invalid credentials' });
    if (user.account_status !== 'active') return res.status(403).json({ error: 'Account is not active. Contact compliance support.' });
    const token = issueAccessToken(user);
    await audit(pool, req, 'user.login', 'user', user.id);
    res.json({ accessToken: token, tokenType: 'Bearer', expiresInMinutes: 15, user: { id:user.id,email:user.email,fullName:user.full_name,role:user.role,kycStatus:user.kyc_status } });
  } catch (e) { next(e); }
});

router.get('/me', authenticate, async (req,res,next) => {
  try {
    const r=await pool.query(`SELECT id,email,full_name,role,account_status,kyc_status,country_code,created_at FROM users WHERE id=$1`,[req.auth.sub]);
    if(!r.rowCount) return res.status(404).json({error:'User not found'});
    res.json({user:r.rows[0]});
  } catch(e){next(e);}
});

router.post('/password/forgot', async (req,res,next) => {
  try {
    const {email}=z.object({email:z.string().email()}).parse(req.body);
    const r=await pool.query(`SELECT id,email FROM users WHERE email=lower($1)`,[email]);
    // Always return the same response to prevent account enumeration.
    if(r.rowCount){
      const raw=crypto.randomBytes(32).toString('hex');
      const hash=crypto.createHash('sha256').update(raw).digest('hex');
      await pool.query(`INSERT INTO password_resets(user_id,token_hash,expires_at) VALUES($1,$2,now()+interval '20 minutes')`,[r.rows[0].id,hash]);
      await emailer.sendPasswordReset(email, `${process.env.APP_ORIGIN}/reset-password?token=${raw}`);
    }
    res.json({message:'If the address is registered, recovery instructions will be sent.'});
  } catch(e){next(e);}
});

router.post('/password/reset', async (req,res,next) => {
  try {
    const {token,newPassword}=z.object({token:z.string().min(32),newPassword:z.string().min(12).max(128)}).parse(req.body);
    const hash=crypto.createHash('sha256').update(token).digest('hex');
    const client=await pool.connect();
    try {
      await client.query('BEGIN');
      const r=await client.query(`SELECT id,user_id FROM password_resets WHERE token_hash=$1 AND used_at IS NULL AND expires_at>now() FOR UPDATE`,[hash]);
      if(!r.rowCount){await client.query('ROLLBACK');return res.status(400).json({error:'Invalid or expired reset token'});}
      const passwordHash=await bcrypt.hash(newPassword,12);
      await client.query(`UPDATE users SET password_hash=$1,updated_at=now() WHERE id=$2`,[passwordHash,r.rows[0].user_id]);
      await client.query(`UPDATE password_resets SET used_at=now() WHERE user_id=$1 AND used_at IS NULL`,[r.rows[0].user_id]);
      await client.query(`UPDATE refresh_tokens SET revoked_at=now() WHERE user_id=$1 AND revoked_at IS NULL`,[r.rows[0].user_id]);
      await client.query('COMMIT');
      res.json({message:'Password updated. Please sign in again.'});
    }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
  }catch(e){next(e);}
});
export default router;
