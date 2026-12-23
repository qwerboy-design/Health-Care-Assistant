-- HCA: hide Claude Opus 4.5 from the model selector.
--
-- MANUAL SCRIPT, no numeric prefix on purpose. Run it only after
-- 20261223_add_claude_opus_5_5.sql is applied and Claude Opus 5.5 has answered in production.
--
-- Preview (expect 1 row with is_active = true):
-- SELECT model_name, is_active FROM public.model_pricing WHERE model_name = 'claude-opus-4-5-20251101';
--
-- Expected: UPDATE 1 (UPDATE 0 on a rerun). The row is kept as history.
-- Rollback: supabase/rollback/20261223_down.sql

BEGIN;

UPDATE public.model_pricing AS old
SET is_active = false
WHERE old.model_name = 'claude-opus-4-5-20251101'
  AND old.is_active
  AND EXISTS (
    SELECT 1 FROM public.model_pricing AS replacement
    WHERE replacement.model_name = 'claude-opus-5-5' AND replacement.is_active
  );

COMMIT;
