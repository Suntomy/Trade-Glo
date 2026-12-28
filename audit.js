export async function audit(db, req, action, resourceType, resourceId = null, details = {}) {
  await db.query(
    `INSERT INTO audit_logs(actor_user_id, action, resource_type, resource_id, ip_address, user_agent, details)
     VALUES($1,$2,$3,$4,$5,$6,$7)`,
    [req.auth?.sub || null, action, resourceType, resourceId, req.ip, req.get('user-agent') || null, JSON.stringify(details)]
  );
}
