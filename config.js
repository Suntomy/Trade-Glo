import 'dotenv/config';
export const config = {
  port: Number(process.env.PORT || 8080),
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET,
  jwtIssuer: process.env.JWT_ISSUER || 'global-pilgrim-api',
  accessTokenMinutes: Number(process.env.ACCESS_TOKEN_MINUTES || 15),
  appOrigin: process.env.APP_ORIGIN || 'http://localhost:3000',
  liveTradingEnabled: process.env.LIVE_TRADING_ENABLED === 'true',
  livePaymentsEnabled: process.env.LIVE_PAYMENTS_ENABLED === 'true',
  custodyEnabled: process.env.CUSTODY_ENABLED === 'true',
  nodeEnv: process.env.NODE_ENV || 'development'
};
if (!config.databaseUrl) throw new Error('DATABASE_URL is required');
if (!config.jwtSecret || config.jwtSecret.length < 32) throw new Error('JWT_SECRET must be at least 32 characters');
if (config.nodeEnv === 'production' && config.jwtSecret.includes('replace')) throw new Error('Set a unique production JWT_SECRET');
