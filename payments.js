// Use a hosted/tokenized payment page from an approved acquirer.
// Do not collect/store PAN, CVV or PIN in this API.
export class PaymentsAdapter {
  async createHostedCheckout(_request) {
    throw new Error('PAYMENT_PROVIDER_NOT_CONFIGURED');
  }
  verifyWebhook(_headers, _rawBody) {
    return false; // Provider-specific signature verification is mandatory.
  }
}
