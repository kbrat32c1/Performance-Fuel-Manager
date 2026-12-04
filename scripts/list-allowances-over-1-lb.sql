-- Read-only. Lists team events and official weigh-ins saved with an allowance above 1 lb.
-- Does not INSERT, UPDATE, or DELETE. Run in the Supabase SQL editor
-- (Dashboard → SQL Editor → New query → paste → Run).
--
-- NCAA allows at most 1 lb. The app keeps these rows as saved and uses 1 lb
-- for the scale limit until someone edits that event or weigh-in on purpose.

SELECT 'team_event' AS kind,
       e.id::text AS id,
       t.name AS team_name,
       e.name AS label,
       e.event_date::text AS on_date,
       e.allowance_lb::numeric AS allowance_lb
FROM team_events e
JOIN teams t ON t.id = e.team_id
WHERE e.allowance_lb > 1

UNION ALL

SELECT 'official_weigh_in' AS kind,
       p.user_id::text AS id,
       NULL AS team_name,
       w->>'date' AS label,
       w->>'date' AS on_date,
       (w->>'allowance')::numeric AS allowance_lb
FROM descent_plans p
CROSS JOIN LATERAL jsonb_array_elements(p.weigh_ins) AS w
WHERE COALESCE((w->>'allowance')::numeric, 0) > 1

ORDER BY kind, on_date;
