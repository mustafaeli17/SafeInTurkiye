-- Applies after the owner meter and 20261229000100_safe_ai_usage_outcomes.sql.
-- The migration is the single source of truth. Do not reapply the draft.
-- Read-only counters for authorized database operators. No questions or secrets.
select count(*) as attempts, count(r.dispatch_id) as acknowledgements,
       count(*) filter (where r.outcome='accepted') as accepted,
       count(*) filter (where r.outcome='content_rejected') as content_rejected,
       count(a.dispatch_id) as unverified_at_full_cap,
       count(*) filter (where r.dispatch_id is null and a.dispatch_id is null) as pending,
       coalesce(sum(h.micro_usd),0) as reserved_micro_usd,
       coalesce(sum(r.input_tokens),0) as input_tokens,
       coalesce(sum(r.output_tokens),0) as output_tokens
from safe_ai_private.pilot_hold h
left join safe_ai_private.pilot_receipt r using(dispatch_id)
left join safe_ai_private.pilot_reconciliation a using(dispatch_id);
