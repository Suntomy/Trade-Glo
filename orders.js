import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db.js';
import { authenticate } from '../security.js';
import { config } from '../config.js';
import { audit } from '../audit.js';
import { ExecutionAdapter } from '../adapters/execution.js';
const router=Router(); router.use(authenticate);
const execution=new ExecutionAdapter();

router.post('/',async(req,res,next)=>{
 try{
  const x=z.object({accountId:z.string().uuid(),instrumentId:z.string().uuid(),clientOrderId:z.string().min(8).max(80),side:z.enum(['buy','sell']),orderType:z.enum(['market','limit','stop','stop_limit']),quantity:z.number().positive().max(100000000),limitPrice:z.number().positive().optional(),timeInForce:z.enum(['day','gtc','ioc','fok']).default('day'),mode:z.enum(['paper','live']).default('paper')}).parse(req.body);
  const acct=await pool.query(`SELECT id,status FROM accounts WHERE id=$1 AND user_id=$2`,[x.accountId,req.auth.sub]);
  if(!acct.rowCount)return res.status(404).json({error:'Account not found'});
  if(acct.rows[0].status!=='active')return res.status(403).json({error:'Account is not active'});
  const ins=await pool.query(`SELECT id,enabled FROM instruments WHERE id=$1`,[x.instrumentId]);
  if(!ins.rowCount)return res.status(404).json({error:'Instrument not found'});
  if(x.mode==='live' && !config.liveTradingEnabled)return res.status(423).json({error:'Live trading is disabled. Regulatory and provider activation is required.'});
  if(x.mode==='live'){
    // Fail closed until a named, contracted, tested broker adapter is installed.
    await execution.submitOrder(x);
    return res.status(501).json({error:'No live execution provider is configured'});
  }
  const r=await pool.query(
   `INSERT INTO orders(user_id,account_id,instrument_id,client_order_id,side,order_type,quantity,limit_price,time_in_force,mode,status)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,'paper','received') RETURNING *`,
   [req.auth.sub,x.accountId,x.instrumentId,x.clientOrderId,x.side,x.orderType,x.quantity,x.limitPrice||null,x.timeInForce]
  );
  await audit(pool,req,'order.paper_received','order',r.rows[0].id,{symbolInstrumentId:x.instrumentId});
  res.status(201).json({order:r.rows[0],message:'Paper order received. No market order was sent.'});
 }catch(e){next(e);}
});
router.get('/',async(req,res,next)=>{
 try{const r=await pool.query(`SELECT * FROM orders WHERE user_id=$1 ORDER BY created_at DESC LIMIT 100`,[req.auth.sub]);res.json({orders:r.rows});}catch(e){next(e);}
});
export default router;
