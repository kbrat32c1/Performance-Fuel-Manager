-- ============================================================================
-- PERFORMANCE FUEL MANAGER - CAP WEIGH-IN ALLOWANCE AT 0 OR 1 LB
-- Run this in the Supabase SQL Editor AFTER supabase-team-allowance-migration.sql
-- and supabase-descent-plan-migration.sql. Safe to re-run.
--
-- NCAA allows at most 1 lb over the weight class at weigh-in.
-- This script does not UPDATE or DELETE any row. A value already saved above
-- 1 lb stays in the table. New saves must be 0 or 1. Re-saving an old row
-- without changing that number is still allowed, so editing the rest of the
-- plan does not force a rewrite.
--
-- The app writes team events and descent plans straight to Supabase, so this
-- trigger is the server check. There is no separate API for these fields.
-- ============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION team_events_allowance_cap()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.allowance_lb IS NULL OR NEW.allowance_lb < 0 THEN
    RAISE EXCEPTION 'Allowance is 0 or 1 lb';
  END IF;
  IF NEW.allowance_lb > 1 THEN
    IF TG_OP = 'UPDATE' AND OLD.allowance_lb IS NOT DISTINCT FROM NEW.allowance_lb THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'Allowance is 0 or 1 lb';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS team_events_allowance_cap ON team_events;
CREATE TRIGGER team_events_allowance_cap
  BEFORE INSERT OR UPDATE ON team_events
  FOR EACH ROW
  EXECUTE FUNCTION team_events_allowance_cap();

-- Drop the old "0 to 2" check. Do not replace it with a validating CHECK:
-- a CHECK would reject an update that leaves an old 2 lb row unchanged.
ALTER TABLE team_events DROP CONSTRAINT IF EXISTS team_events_allowance_lb_check;

CREATE OR REPLACE FUNCTION descent_plans_allowance_cap()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  elem jsonb;
  allow_lb numeric;
  old_allow numeric;
  prior_weigh_ins jsonb;
BEGIN
  IF NEW.weigh_ins IS NULL OR jsonb_typeof(NEW.weigh_ins) <> 'array' THEN
    RAISE EXCEPTION 'weigh_ins must be a list';
  END IF;

  -- The app saves with INSERT ... ON CONFLICT (upsert). That still runs this
  -- BEFORE INSERT trigger, so OLD is empty even when the athlete already has
  -- a plan. Read the stored list so an unchanged allowance above 1 lb can stay.
  prior_weigh_ins := NULL;
  IF TG_OP = 'UPDATE' THEN
    prior_weigh_ins := OLD.weigh_ins;
  ELSIF NEW.user_id IS NOT NULL THEN
    SELECT p.weigh_ins INTO prior_weigh_ins
    FROM descent_plans p
    WHERE p.user_id = NEW.user_id;
  END IF;

  FOR elem IN SELECT value FROM jsonb_array_elements(NEW.weigh_ins)
  LOOP
    BEGIN
      allow_lb := COALESCE((elem->>'allowance')::numeric, 0);
    EXCEPTION WHEN invalid_text_representation THEN
      RAISE EXCEPTION 'Allowance is 0 or 1 lb';
    END;

    IF allow_lb < 0 OR allow_lb <> trunc(allow_lb) THEN
      RAISE EXCEPTION 'Allowance is 0 or 1 lb';
    END IF;

    IF allow_lb > 1 THEN
      old_allow := NULL;
      IF prior_weigh_ins IS NOT NULL AND jsonb_typeof(prior_weigh_ins) = 'array' THEN
        SELECT (o->>'allowance')::numeric INTO old_allow
        FROM jsonb_array_elements(prior_weigh_ins) AS o
        WHERE o->>'date' = elem->>'date'
        LIMIT 1;
      END IF;
      IF old_allow IS NULL OR old_allow IS DISTINCT FROM allow_lb THEN
        RAISE EXCEPTION 'Allowance is 0 or 1 lb';
      END IF;
    END IF;
  END LOOP;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS descent_plans_allowance_cap ON descent_plans;
CREATE TRIGGER descent_plans_allowance_cap
  BEFORE INSERT OR UPDATE ON descent_plans
  FOR EACH ROW
  EXECUTE FUNCTION descent_plans_allowance_cap();

COMMIT;
