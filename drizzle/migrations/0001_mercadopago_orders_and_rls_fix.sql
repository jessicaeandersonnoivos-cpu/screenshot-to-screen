ALTER TABLE public.contributions
  ADD COLUMN IF NOT EXISTS guest_email text,
  ADD COLUMN IF NOT EXISTS mp_order_id text,
  ADD COLUMN IF NOT EXISTS payment_method text NOT NULL DEFAULT 'pix_manual',
  ADD COLUMN IF NOT EXISTS idempotency_key text,
  ADD COLUMN IF NOT EXISTS mp_status text,
  ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'BRL',
  ADD COLUMN IF NOT EXISTS provider text NOT NULL DEFAULT 'pix_manual';

CREATE UNIQUE INDEX IF NOT EXISTS contributions_mp_order_id_uidx
  ON public.contributions (mp_order_id)
  WHERE mp_order_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS contributions_idempotency_key_uidx
  ON public.contributions (idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS contributions_txid_uidx
  ON public.contributions (txid);

-- Fix RLS tautology on wedding_settings (restrict public read to singleton row id = 1)
DROP POLICY IF EXISTS "Anyone can read settings" ON public.wedding_settings;
CREATE POLICY "Anyone can read public wedding settings"
  ON public.wedding_settings
  FOR SELECT
  TO anon, authenticated
  USING (id = 1);

-- Fix RLS tautology on rsvps INSERT
DROP POLICY IF EXISTS "Guests submit RSVP" ON public.rsvps;
CREATE POLICY "Guests submit RSVP"
  ON public.rsvps
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    length(trim(full_name)) >= 2
    AND length(trim(phone)) >= 6
    AND party_size >= 1
    AND party_size <= 20
  );