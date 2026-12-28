-- Deployed through supabase/migrations/20261228212848_safe_ai_owner_trial_meter.sql.
-- The migration is the single source of truth. Do not reapply the draft.
-- Read-only counters for authorized database operators. No questions or secrets.
select count(*) as attempts, count(r.dispatch_id) as acknowledgements,
       count(*) - count(r.dispatch_id) as pending,
       coalesce(sum(h.micro_usd),0) as reserved_micro_usd,
       coalesce(sum(r.input_tokens),0) as input_tokens,
       coalesce(sum(r.output_tokens),0) as output_tokens
from safe_ai_private.pilot_hold h
left join safe_ai_private.pilot_receipt r using(dispatch_id);
