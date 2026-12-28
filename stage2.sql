BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS broker_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_code TEXT NOT NULL UNIQUE,
  legal_entity_id UUID NOT NULL,
  environment TEXT NOT NULL CHECK (environment IN ('sandbox','production')),
  status TEXT NOT NULL DEFAULT 'disabled' CHECK (status IN ('disabled','pending_certification','active','suspended')),
  capabilities JSONB NOT NULL DEFAULT '{}'::jsonb,
  secret_reference TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS agency_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL,
  broker_connection_id UUID REFERENCES broker_connections(id),
  client_order_id TEXT NOT NULL,
  instrument_id TEXT NOT NULL,
  asset_class TEXT NOT NULL,
  side TEXT NOT NULL CHECK (side IN ('buy','sell')),
  order_type TEXT NOT NULL CHECK (order_type IN ('market','limit','stop','stop_limit')),
  quantity NUMERIC(28,10) NOT NULL CHECK (quantity > 0),
  limit_price NUMERIC(28,10),
  time_in_force TEXT NOT NULL DEFAULT 'day',
  currency CHAR(3) NOT NULL,
  status TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received','risk_pending','approved','queued','submitted','partially_filled','filled','cancel_pending','cancelled','rejected','failed')),
  broker_order_id TEXT,
  idempotency_key TEXT NOT NULL UNIQUE,
  rejection_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(customer_id, client_order_id)
);

CREATE INDEX IF NOT EXISTS agency_orders_customer_created_idx ON agency_orders(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS agency_orders_status_idx ON agency_orders(status);

CREATE TABLE IF NOT EXISTS order_events (
  id BIGSERIAL PRIMARY KEY,
  order_id UUID NOT NULL REFERENCES agency_orders(id),
  event_type TEXT NOT NULL,
  event_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS outbox_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  aggregate_type TEXT NOT NULL,
  aggregate_id UUID NOT NULL,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processing','delivered','dead_letter')),
  attempts INTEGER NOT NULL DEFAULT 0,
  available_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  delivered_at TIMESTAMPTZ,
  last_error TEXT
);
CREATE INDEX IF NOT EXISTS outbox_pending_idx ON outbox_events(status, available_at);

CREATE TABLE IF NOT EXISTS ledger_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  legal_entity_id UUID NOT NULL,
  owner_type TEXT NOT NULL CHECK (owner_type IN ('customer','broker','bank','platform','custody')),
  owner_id UUID,
  account_code TEXT NOT NULL,
  currency CHAR(3) NOT NULL,
  account_type TEXT NOT NULL CHECK (account_type IN ('asset','liability','equity','income','expense')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','frozen','closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(legal_entity_id, account_code, currency)
);

CREATE TABLE IF NOT EXISTS ledger_journals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  legal_entity_id UUID NOT NULL,
  reference_type TEXT NOT NULL,
  reference_id TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','posted','reversed')),
  posted_at TIMESTAMPTZ,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(legal_entity_id, reference_type, reference_id)
);

CREATE TABLE IF NOT EXISTS ledger_entries (
  id BIGSERIAL PRIMARY KEY,
  journal_id UUID NOT NULL REFERENCES ledger_journals(id),
  account_id UUID NOT NULL REFERENCES ledger_accounts(id),
  currency CHAR(3) NOT NULL,
  debit NUMERIC(28,10) NOT NULL DEFAULT 0 CHECK (debit >= 0),
  credit NUMERIC(28,10) NOT NULL DEFAULT 0 CHECK (credit >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((debit = 0 AND credit > 0) OR (credit = 0 AND debit > 0))
);
CREATE INDEX IF NOT EXISTS ledger_entries_journal_idx ON ledger_entries(journal_id);

CREATE TABLE IF NOT EXISTS broker_reconciliations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  broker_connection_id UUID NOT NULL REFERENCES broker_connections(id),
  statement_reference TEXT NOT NULL,
  statement_date DATE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('received','matched','breaks_found','approved')),
  totals JSONB NOT NULL DEFAULT '{}'::jsonb,
  break_report JSONB NOT NULL DEFAULT '[]'::jsonb,
  reviewed_by UUID,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(broker_connection_id, statement_reference)
);

CREATE TABLE IF NOT EXISTS custody_instructions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL,
  asset_code TEXT NOT NULL,
  network_or_venue TEXT NOT NULL,
  instruction_type TEXT NOT NULL CHECK (instruction_type IN ('deposit','withdrawal','internal_transfer')),
  amount NUMERIC(28,10) NOT NULL CHECK (amount > 0),
  destination_reference TEXT,
  status TEXT NOT NULL DEFAULT 'blocked' CHECK (status IN ('blocked','pending_review','approved','executed','rejected','cancelled')),
  approval_ticket UUID,
  external_reference TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS control_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  action_type TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id UUID NOT NULL,
  requested_by UUID NOT NULL,
  approved_by UUID,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','expired')),
  rationale TEXT NOT NULL,
  evidence JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  decided_at TIMESTAMPTZ,
  CHECK (approved_by IS NULL OR approved_by <> requested_by)
);

CREATE OR REPLACE FUNCTION prevent_posted_ledger_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE journal_status TEXT;
BEGIN
  SELECT status INTO journal_status FROM ledger_journals WHERE id = COALESCE(OLD.journal_id, NEW.journal_id);
  IF journal_status = 'posted' THEN
    RAISE EXCEPTION 'Posted ledger entries are immutable; post a compensating journal';
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS ledger_entries_immutable ON ledger_entries;
CREATE TRIGGER ledger_entries_immutable
BEFORE UPDATE OR DELETE ON ledger_entries
FOR EACH ROW EXECUTE FUNCTION prevent_posted_ledger_mutation();

COMMIT;
