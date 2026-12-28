import { config } from '../../../src/config.js';

export function assertCapability(capability) {
  const gates = {
    trading: config.liveTradingEnabled,
    payments: config.livePaymentsEnabled,
    custody: process.env.CUSTODY_ENABLED === 'true'
  };
  if (!(capability in gates)) throw new Error(`Unknown capability: ${capability}`);
  if (!gates[capability]) {
    const error = new Error(`${capability} capability is disabled pending regulatory and provider approval`);
    error.code = 'CAPABILITY_DISABLED';
    error.statusCode = 423;
    throw error;
  }
}

export function capabilityStatus() {
  return {
    trading: config.liveTradingEnabled,
    payments: config.livePaymentsEnabled,
    custody: process.env.CUSTODY_ENABLED === 'true'
  };
}
