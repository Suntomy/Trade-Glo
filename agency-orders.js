import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../../src/security.js';
import { createAgencyOrder } from '../domain/order-router.js';

const router = Router();
router.use(authenticate);

const orderSchema = z.object({
  clientOrderId: z.string().min(8).max(80),
  instrumentId: z.string().min(1).max(80),
  assetClass: z.enum(['equity','etf','bond','fx','future','option','fund','digital_asset']),
  side: z.enum(['buy','sell']),
  orderType: z.enum(['market','limit','stop','stop_limit']),
  quantity: z.number().positive(),
  limitPrice: z.number().positive().optional(),
  timeInForce: z.enum(['day','gtc','ioc','fok']).default('day'),
  currency: z.string().regex(/^[A-Z]{3}$/),
  idempotencyKey: z.string().min(16).max(128)
});

router.post('/', async (req, res, next) => {
  try {
    const input = orderSchema.parse(req.body);
    const result = await createAgencyOrder(req.auth.sub, input);
    res.status(result.duplicate ? 200 : 202).json({
      orderId: result.id,
      status: result.status,
      duplicate: result.duplicate,
      message: 'Order recorded. No broker submission occurs in this stage.'
    });
  } catch (error) {
    if (error.code === 'CAPABILITY_DISABLED') return res.status(423).json({ error: error.message });
    next(error);
  }
});

export default router;
