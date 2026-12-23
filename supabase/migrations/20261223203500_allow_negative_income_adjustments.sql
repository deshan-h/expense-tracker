-- Allow negative adjustment entries on Income / POS Income transactions
-- (e.g. POS Income Reconciliation or POS sync periods where shop expenses exceed sales)
-- while keeping Expense transactions non-negative.
ALTER TABLE public.transactions
  DROP CONSTRAINT IF EXISTS transactions_amount_check;

ALTER TABLE public.transactions
  ADD CONSTRAINT transactions_amount_check
  CHECK (
    amount >= 0
    OR (type IN ('Income', 'POS Income') AND amount <> 0)
  );
