// Deliberately fail closed. Add a broker-specific adapter only after legal,
// compliance, exchange access, client-money and operational approvals.
export class ExecutionAdapter {
  async submitOrder(_order) {
    throw new Error('LIVE_EXECUTION_ADAPTER_NOT_CONFIGURED');
  }
  async cancelOrder(_providerOrderId) {
    throw new Error('LIVE_EXECUTION_ADAPTER_NOT_CONFIGURED');
  }
}
