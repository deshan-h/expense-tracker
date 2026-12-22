-- Normalized Wallets table linked to existing savings records
CREATE TABLE IF NOT EXISTS public.wallets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  bank_name text DEFAULT '',
  account_number text DEFAULT '',
  account_type text NOT NULL DEFAULT 'Savings',
  color text NOT NULL DEFAULT 'emerald',
  notes text DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Prevent duplicate wallet names (case-insensitive)
CREATE UNIQUE INDEX IF NOT EXISTS idx_wallets_name_lower
  ON public.wallets (lower(trim(name)));

CREATE INDEX IF NOT EXISTS idx_wallets_account_type
  ON public.wallets (account_type);

-- Enable RLS (authenticated personal access)
ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'wallets' AND policyname = 'Allow authenticated full access to wallets'
  ) THEN
    CREATE POLICY "Allow authenticated full access to wallets"
      ON public.wallets
      FOR ALL
      TO authenticated
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;

-- Link savings table to wallets with indexed foreign key
ALTER TABLE public.savings
  ADD COLUMN IF NOT EXISTS wallet_id uuid REFERENCES public.wallets(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_savings_wallet_id
  ON public.savings (wallet_id);

-- Ensure default "NSB Savings" wallet exists and assign all existing savings records to it
DO $$
DECLARE
  v_nsb_id uuid;
BEGIN
  SELECT id INTO v_nsb_id
  FROM public.wallets
  WHERE lower(trim(name)) = 'nsb savings'
  LIMIT 1;

  IF v_nsb_id IS NULL THEN
    INSERT INTO public.wallets (name, bank_name, account_number, account_type, color, notes)
    VALUES ('NSB Savings', 'NSB', '', 'Savings', 'emerald', 'Default wallet for existing savings records')
    RETURNING id INTO v_nsb_id;
  END IF;

  UPDATE public.savings
  SET wallet_id = v_nsb_id
  WHERE wallet_id IS NULL;
END $$;
