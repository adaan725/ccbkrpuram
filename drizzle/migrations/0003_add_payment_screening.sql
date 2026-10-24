ALTER TABLE public.payment_submissions
  ADD COLUMN ocr_txn_id text,
  ADD COLUMN ocr_amount integer,
  ADD COLUMN screening_status text NOT NULL DEFAULT 'PENDING',
  ADD COLUMN screening_reason text,
  ADD COLUMN duplicate_flag boolean NOT NULL DEFAULT false,
  ADD COLUMN screened_at timestamptz;

CREATE INDEX payment_submissions_utr_idx ON public.payment_submissions (upper(utr));

COMMENT ON COLUMN public.payment_submissions.screening_status IS 'PENDING | PROCESSING | SCREENING_PASSED | REVIEW_REQUIRED — automated OCR screening only; never proof of payment. Manual admin approval still required.';