# Deployment and operations runbook (stage 2)

## 1. Environment separation
Maintain separate cloud accounts/subscriptions and Kubernetes clusters for development, test, staging and production. Production must have separate identities, networks, databases, secrets, encryption keys and broker credentials. Never share production secrets with CI pull-request jobs.

## 2. Multi-cloud topology
- AWS: private VPC, private EKS cluster, managed PostgreSQL, KMS, Secrets Manager, CloudTrail and centralized security logging.
- Azure: private VNet, private AKS cluster, managed PostgreSQL, Key Vault, Azure Activity Logs and centralized security logging.
- Deploy the same signed application image to both clouds from a controlled release pipeline. Do not run two independent writable ledgers for the same legal entity.
- Pick one primary region/cloud per legal entity and booking location. Use tested asynchronous replication/backup to the recovery environment; define RPO/RTO contractually.
- Failover is a controlled runbook, not automatic active-active database writes. Fence the old primary before promoting a standby.

## 3. Provisioning
1. Review each Terraform provider version and complete missing identity, private endpoint, ingress, DNS, WAF, policy, logging, backup and network controls.
2. Run `terraform fmt -check`, `terraform validate`, security scanning and plan review.
3. Apply first to non-production using a human-reviewed CI identity.
4. Confirm private cluster access, workload identity, secrets retrieval, encryption, logs, alerts and backup restore.
5. Deploy application image by immutable digest, not mutable tag.
6. Run schema migration as a one-shot job with a reviewed database role; app runtime role must not own schema.
7. Verify health endpoints, audit events, rate limits, authentication, authorization and feature gates.

## 4. Database and ledger
- Run `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/stage2.sql`.
- Implement a posting procedure that validates total debits equal total credits per currency and posts journal plus entries atomically. The schema is a foundation, not a complete accounting engine.
- Reconcile customer cash/positions to broker and bank/custodian statements daily or more frequently according to risk and rules.
- Never update a posted entry. Correct errors with compensating journals.
- Separate customer liabilities, safeguarded cash/asset accounts, broker receivables/payables, fees and corporate operating accounts.

## 5. Security baseline
- TLS 1.2+ in transit; encryption at rest with cloud KMS-managed keys.
- Use workload identity and short-lived tokens; no static cloud access keys in workloads.
- Broker secrets stored in a managed vault; least privilege and separate read/order scopes.
- Admin MFA, privileged access management, just-in-time elevation, dual control for sensitive changes.
- Centralized immutable audit logs; alert on admin changes, unusual withdrawals, key access, failed logins and configuration drift.
- SAST, dependency/SBOM scanning, container scanning, IaC scanning, DAST and independent penetration testing.
- Document incident response, breach notification, retention, deletion and legal hold.

## 6. Recovery and resilience
- Back up encrypted databases and object storage to a separate account/provider.
- Test restore from backup at least quarterly and after major architecture changes.
- Run regional failure, cloud-provider outage, broker outage, DNS failure, credential compromise and ransomware exercises.
- Define RPO/RTO per service; order ingress and ledger require different recovery semantics.
- Broker order state must be reconciled before retrying after ambiguous network failures; never blindly replay a non-idempotent order.

## 7. Go-live gates
All of the following are required before enabling any live capability:
1. Written regulatory permissions for the legal entity, services, asset classes and countries.
2. Executed provider agreements and production credentials.
3. Provider certification and market-data licensing.
4. KYC/AML/sanctions, complaints, disclosures, suitability/appropriateness and reporting controls as applicable.
5. Approved client-money/custody model and independently tested reconciliation.
6. Security assessment, penetration test, operational resilience and incident runbooks.
7. Finance, compliance, risk, security and board sign-off.
8. Formal change approval to update each feature gate separately.

Do not turn on `LIVE_TRADING_ENABLED`, `LIVE_PAYMENTS_ENABLED` or `CUSTODY_ENABLED` merely because the service deploys successfully.
