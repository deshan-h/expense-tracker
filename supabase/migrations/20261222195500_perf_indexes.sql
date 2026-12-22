-- Performance indexes for fast date-range & type queries
CREATE INDEX IF NOT EXISTS idx_transactions_date_desc
  ON public.transactions (date DESC);

CREATE INDEX IF NOT EXISTS idx_transactions_type_date
  ON public.transactions (type, date DESC);

CREATE INDEX IF NOT EXISTS idx_savings_date_desc
  ON public.savings (date DESC);

CREATE INDEX IF NOT EXISTS idx_savings_wallet_date
  ON public.savings (wallet_id, date DESC);

CREATE INDEX IF NOT EXISTS idx_lent_money_status_debt_type
  ON public.lent_money (status, debt_type);
