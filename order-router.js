import { pool } from '../../../src/db.js';
import { assertCapability } from './feature-gates.js';

const ALLOWED_CLASSES = new Set(['equity','etf','bond','fx','future','option','fund','digital_asset']);

export async function createAgencyOrder(userId, input) {
  // Server-side gate. This must remain closed until formal regulatory/provider approval.
  assertCapability('trading');

  if (!ALLOWED_CLASSES.has(input.assetClass)) throw Object.assign(new Error('Unsupported asset class'), { statusCode: 400 });
  if (!Number.isFinite(Number(input.quantity)) || Number(input.quantity) <= 0) throw Object.assign(new Error('Quantity must be positive'), { statusCode: 400 });
  if (!input.idempotencyKey || input.idempotencyKey.length < 16) throw Object.assign(new Error('A 16+ character idempotency key is required'), { statusCode: 400 });
  if (input.orderType === 'limit' && !(Number(input.limitPrice) > 0)) throw Object.assign(new Error('Limit orders require a positive limit price'), { statusCode: 400 });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const insert = await client.query(
      `INSERT INTO agency_orders
       (customer_id, client_order_id, instrument_id, asset_class, side, order_type, quantity, limit_price, time_in_force, currency, idempotency_key, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'received')
       ON CONFLICT (idempotency_key) DO NOTHING
       RETURNING id, status, created_at`,
      [userId, input.clientOrderId, input.instrumentId, input.assetClass, input.side, input.orderType,
       input.quantity, input.limitPrice || null, input.timeInForce || 'day', input.currency, input.idempotencyKey]
    );

    if (!insert.rowCount) {
      const prior = await client.query('SELECT id, status, created_at FROM agency_orders WHERE idempotency_key=$1 AND customer_id=$2', [input.idempotencyKey, userId]);
      if (!prior.rowCount) throw Object.assign(new Error('Idempotency key conflict'), { statusCode: 409 });
      await client.query('COMMIT');
      return { ...prior.rows[0], duplicate: true };
    }

    const order = insert.rows[0];
    await client.query(
      `INSERT INTO order_events(order_id,event_type,event_payload) VALUES($1,'order.received',$2::jsonb)`,
      [order.id, JSON.stringify({ clientOrderId: input.clientOrderId, instrumentId: input.instrumentId })]
    );
    // Durable outbox only. No broker worker or external order submission is enabled.
    await client.query(
      `INSERT INTO outbox_events(aggregate_type,aggregate_id,event_type,payload)
       VALUES('agency_order',$1,'agency_order.received',$2::jsonb)`,
      [order.id, JSON.stringify({ orderId: order.id })]
    );
    await client.query('COMMIT');
    return { ...order, duplicate: false };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
