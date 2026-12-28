import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { config } from './config.js';
import { pool } from './db.js';
import authRoutes from './routes/auth.js';
import adminRoutes from './routes/admin.js';
import orderRoutes from './routes/orders.js';
import agencyOrderRoutes from './stage2/src/routes/agency-orders.js';

const app=express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
app.disable('x-powered-by');
app.set('trust proxy',1);
app.use(helmet());
app.use(cors({origin:config.appOrigin,methods:['GET','POST','PATCH','OPTIONS'],allowedHeaders:['Content-Type','Authorization'],credentials:false}));
app.use(express.json({limit:'32kb'}));
app.use(rateLimit({windowMs:60_000,limit:120,standardHeaders:'draft-7',legacyHeaders:false}));
app.use(express.static(path.resolve(__dirname, '../public'), { index: 'index.html', maxAge: config.nodeEnv === 'production' ? '1h' : 0 }));
app.get('/health/live',(_req,res)=>res.json({status:'ok'}));
app.get('/health/ready',async(_req,res)=>{
 try{await pool.query('SELECT 1');res.json({status:'ready',liveTradingEnabled:config.liveTradingEnabled});}
 catch{res.status(503).json({status:'not_ready'});}
});
app.use('/v1/auth',authRoutes);
app.use('/v1/admin',adminRoutes);
app.use('/v1/orders',orderRoutes);
app.use('/v1/agency-orders',agencyOrderRoutes);
app.use((req,res)=>res.status(404).json({error:'Not found'}));
app.use((err,_req,res,_next)=>{
 if(err?.name==='ZodError')return res.status(400).json({error:'Invalid request',details:err.issues.map(i=>({path:i.path,message:i.message}))});
 console.error(err);
 res.status(500).json({error:'Internal server error'});
});
app.listen(config.port,()=>console.log(`Global Pilgrim API listening on ${config.port}; live trading=${config.liveTradingEnabled}`));
