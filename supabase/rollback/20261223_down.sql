-- Rollback for 20261223_add_claude_opus_5_5 and deactivate_claude_opus_4_5. Nothing is deleted.
-- claude-opus-4-5-20251101 retires on 2027-01-22; after that this only restores the selector entry.

BEGIN;

UPDATE public.model_pricing SET is_active = true WHERE model_name = 'claude-opus-4-5-20251101';
UPDATE public.model_pricing SET is_active = false WHERE model_name = 'claude-opus-5-5';

COMMIT;
