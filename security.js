import jwt from 'jsonwebtoken';
import { config } from './config.js';

export function issueAccessToken(user) {
  return jwt.sign({ sub: user.id, role: user.role, email: user.email }, config.jwtSecret, {
    issuer: config.jwtIssuer, expiresIn: `${config.accessTokenMinutes}m`, audience: 'gpt-api'
  });
}
export function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  try {
    req.auth = jwt.verify(token, config.jwtSecret, { issuer: config.jwtIssuer, audience: 'gpt-api' });
    next();
  } catch { return res.status(401).json({ error: 'Invalid or expired access token' }); }
}
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.auth || !roles.includes(req.auth.role)) return res.status(403).json({ error: 'Insufficient permissions' });
    next();
  };
}
