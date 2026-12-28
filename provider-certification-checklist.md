# Broker, market-data, payment and custody provider certification checklist

## Agency broker (required before any live order)
- Verify broker legal entity, regulator, permissions, financial standing, jurisdictions and permitted customer types.
- Signed introducing/agency agreement; define who is principal, execution venue, client-money holder, custodian, recordkeeper and complaint handler.
- Confirm instruments, countries, trading hours, fractional/short/derivative permissions and prohibited customer locations.
- Obtain sandbox credentials and technical specifications; validate OAuth/mTLS, IP allowlists, key rotation, rate limits and incident contacts.
- Agree idempotency semantics, order acknowledgement meaning, cancel/replace race handling, execution IDs, partial fills, busts/corrections and drop-copy/stream guarantees.
- Agree routing policy, best execution obligations, venue disclosure, order handling, conflicts, fees, market-data entitlements and transaction reporting allocation.
- Complete conformance tests, outage/failover tests, reconciliation, kill-switch tests and operational support runbooks.
- Confirm provider's approval for Global Pilgrim's exact legal entity, brand, domain, business model and target countries.

## Custody (separate regulatory workstream)
- Obtain written local legal analysis of custody/depository/client-asset perimeter for each asset class and country.
- Secure required licenses/permissions before holding, controlling, safeguarding or arranging custody of customer assets.
- Document segregation, beneficial ownership, insolvency remoteness, reconciliation frequency, shortfall handling and client disclosures.
- HSM/MPC architecture, key ceremonies, quorum/dual control, recovery, access reviews, transaction policy, signing limits and independent key audit.
- For digital assets: chain/network support, address screening, sanctions controls, travel-rule obligations where applicable, blockchain analytics, hot/warm/cold policy and incident response.
- For securities: CSD/registrar/sub-custodian links, corporate actions, proxy voting, settlement finality and asset position reconciliation.
- Insurance, cyber controls, penetration testing, SOC reports, business continuity and disaster-recovery evidence.

## Payments and customer money
- Use licensed payment/banking partners until separately authorized to hold customer funds.
- Define safeguarding/segregation, settlement, chargeback, refund, AML monitoring and reconciliation responsibilities.
- Never store raw card PAN/CVV; use hosted fields/tokenization from a PCI-compliant acquirer. Confirm PCI DSS scope with a qualified assessor.
- Provider webhooks must be signed, timestamp-checked, replay-protected and reconciled to provider statements.

## Go-live sign-off
- Legal/compliance, MLRO, security, finance/treasury, operations and board approvals recorded.
- No unresolved critical/high penetration-test findings.
- Independent ledger and broker reconciliation sign-off.
- Tested disaster recovery and incident exercises.
- Feature gates remain false until a formal change ticket records all approvals and rollback criteria.
