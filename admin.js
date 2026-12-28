import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db.js';
import { authenticate, requireRole } from '../security.js';
import { audit } from '../audit.js';
const router=Router();
router.use(authenticate,requireRole('admin','finance','compliance'));

router.get('/users',async(req,res,next)=>{
 try{
  const r=await pool.query(`SELECT id,email,full_name,role,account_status,kyc_status,created_at FROM users ORDER BY created_at DESC LIMIT 200`);
  res.json({users:r.rows});
 }catch(e){next(e);}
});
router.patch('/users/:id/status',requireRole('admin','compliance'),async(req,res,next)=>{
 try{
  const {status}=z.object({status:z.enum(['pending','active','suspended','closed'])}).parse(req.body);
  const r=await pool.query(`UPDATE users SET account_status=$1,updated_at=now() WHERE id=$2 RETURNING id,email,account_status`,[status,req.params.id]);
  if(!r.rowCount)return res.status(404).json({error:'User not found'});
  await audit(pool,req,'user.status_changed','user',req.params.id,{status});
  res.json({user:r.rows[0]});
 }catch(e){next(e);}
});

// Creates a pending adjustment only. Posting/approval must be a separate, dual-control workflow.
router.post('/ledger-adjustments',requireRole('admin','finance'),async(req,res,next)=>{
 try{
  const x=z.object({accountId:z.string().uuid(),currency:z.string().length(3),amount:z.number().finite().refine(n=>n!==0),reason:z.string().min(10).max(500),idempotencyKey:z.string().uuid()}).parse(req.body);
  const r=await pool.query(
   `INSERT INTO ledger_transactions(idempotency_key,transaction_type,status,created_by,metadata)
    VALUES($1,'adjustment','pending',$2,$3) RETURNING id`,
   [x.idempotencyKey,req.auth.sub,JSON.stringify({accountId:x.accountId,currency:x.currency,amount:x.amount,reason:x.reason})]
  );
  await audit(pool,req,'ledger.adjustment_requested','ledger_transaction',r.rows[0].id,{amount:x.amount,currency:x.currency});
  res.status(202).json({transactionId:r.rows[0].id,status:'pending_approval',message:'A second authorized operator must approve and post this adjustment.'});
 }catch(e){next(e);}
});
export default router;
