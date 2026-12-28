// Implement this adapter only after purchasing/contracting licensed feeds.
// Keep vendor credentials server-side in a secrets manager; never in browser code.
export class MarketDataAdapter {
  async getQuote(_symbol) {
    throw new Error('MARKET_DATA_PROVIDER_NOT_CONFIGURED');
  }
  async subscribe(_symbols, _onQuote) {
    throw new Error('MARKET_DATA_PROVIDER_NOT_CONFIGURED');
  }
}
