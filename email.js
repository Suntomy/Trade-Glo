// Connect an email provider after domain verification (SPF, DKIM, DMARC).
export class EmailAdapter {
  async sendPasswordReset(_email, _resetUrl) {
    if (process.env.NODE_ENV === 'production') throw new Error('EMAIL_PROVIDER_NOT_CONFIGURED');
    console.info('DEV ONLY: password reset requested; configure an email provider before production.');
  }
  async sendVerification(_email, _verificationUrl) {
    if (process.env.NODE_ENV === 'production') throw new Error('EMAIL_PROVIDER_NOT_CONFIGURED');
    console.info('DEV ONLY: verification requested; configure an email provider before production.');
  }
}
