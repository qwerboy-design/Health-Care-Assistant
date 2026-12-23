-- HCA: add Claude Opus 5.5 to model_pricing.
--
-- claude-opus-4-5-20251101 retires on 2027-01-22. The new row copies credits_cost and
-- supports_vision from the row it replaces; the literals are only used when that row is missing.
-- The old row stays active here. Hide it afterwards with
-- supabase/migrations/deactivate_claude_opus_4_5.sql.
--
-- Rerunnable. Expected result: INSERT 0 1 on the first run, INSERT 0 0 afterwards.
-- Rollback: supabase/rollback/20261223_down.sql

INSERT INTO public.model_pricing (model_name, display_name, credits_cost, is_active, supports_vision)
SELECT
  'claude-opus-5-5',
  'Claude Opus 5.5',
  COALESCE(old.credits_cost, 20),
  true,
  COALESCE(old.supports_vision, true)
FROM (SELECT 'claude-opus-4-5-20251101' AS replaces) AS v
LEFT JOIN public.model_pricing AS old
  ON old.model_name = v.replaces
ON CONFLICT (model_name) DO NOTHING;
