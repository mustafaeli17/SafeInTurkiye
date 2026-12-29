-- Completed provider usage and acceptance of the text are separate facts.
-- Preserve old receipts. The old server acknowledged only accepted answers.
alter table safe_ai_private.pilot_receipt
  add column outcome text not null default 'accepted'
  check (outcome in ('accepted','content_rejected'));

-- One historic unresolved hold may be accounted for at the FULL reservation.
-- Never implies a reply or makes up token counts. No automatic write here.
-- Only the DB operator can review it. Neither web workers nor clients can do so.
-- Requires a new independent proof after review. Post-upgrade uncertainty still blocks.
create table safe_ai_private.pilot_reconciliation (
  singleton boolean primary key default true check(singleton),
  dispatch_id uuid unique not null references safe_ai_private.pilot_hold(dispatch_id),
  reviewed_at timestamptz not null default pg_catalog.clock_timestamp(),
  reserved_micro_usd integer not null default 5000 check(reserved_micro_usd=5000)
);
alter table safe_ai_private.pilot_reconciliation enable row level security;
revoke all on safe_ai_private.pilot_reconciliation from public,anon,authenticated,service_role;
grant select on safe_ai_private.pilot_reconciliation to service_role;

create or replace function safe_ai_private.next_slot(p_owner uuid, p_cost_micro_usd integer, p_org text, p_project text, p_key_fingerprint text, checked_at timestamptz)
returns integer
language sql stable security invoker
set search_path = ''
as $$
  with ledger as (
    select count(*)::integer as spent, max(h.reserved_at) as last_dispatch,
      count(*) filter (where r.dispatch_id is null and a.dispatch_id is null) as pending,
      max(a.reviewed_at) as last_review,
      count(*) filter (where a.dispatch_id is not null and
        (r.dispatch_id is not null or a.reviewed_at < h.reserved_at + interval '15 seconds'
        or h.reserved_at >= timestamptz '2026-12-29T00:00:00Z' or a.reserved_micro_usd <> h.micro_usd)) as invalid_review
    from safe_ai_private.pilot_hold h
    left join safe_ai_private.pilot_receipt r using(dispatch_id)
    left join safe_ai_private.pilot_reconciliation a using(dispatch_id)
  )
  select ledger.spent+1
  from safe_ai_private.pilot_proof as proof cross join ledger
  where proof.owner_id = p_owner
    and proof.org = p_org
    and proof.project = p_project
    and proof.key_fingerprint = p_key_fingerprint
    and proof.new_dedicated_production_key_verified
    and proof.environment = 'production'
    and proof.model = 'gpt-5.4-nano'
    and proof.production_approved
    and proof.approved_calls between 1 and 8
    and proof.approved_micro_usd = p_cost_micro_usd * proof.approved_calls
    and proof.business_free_only
    and proof.card_charges_blocked
    and proof.auto_recharge_disabled
    and proof.paid_renewal_disabled
    and proof.fees_blocked
    and proof.provider_key_hard_cap_verified
    -- Remaining provider allowance must cover every unused slot. The initial
    -- key cap cannot exceed the approved total and the ledger never resets.
    and proof.provider_key_hard_cap_micro_usd between
        proof.verified_cost_with_margin_micro_usd * (proof.approved_calls - ledger.spent)
        and proof.approved_micro_usd
    -- ceil((16384 input * 0.20 + 256 output * 1.25) * 1.25) in micro-USD.
    -- Never accept a verifier that understates the conservative cost floor.
    and proof.verified_cost_with_margin_micro_usd between 4496 and p_cost_micro_usd
    and proof.free_credit_micro_usd >= proof.approved_micro_usd
    and proof.verified_at <= checked_at
    and proof.proof_expires_at <= proof.verified_at + interval '15 seconds'
    and proof.proof_expires_at > checked_at + interval '3 seconds'
    and proof.approval_ends_at > checked_at + interval '15 seconds'
    and proof.approval_ends_at <= timestamptz '2027-01-02T21:00:00Z'
    and proof.credit_ends_at > checked_at + interval '15 seconds'
    and proof.credit_ends_at <= timestamptz '2027-01-02T21:00:00Z'
    and current_user = 'service_role'
    and p_cost_micro_usd = 5000
    and ledger.spent < proof.approved_calls
    and ledger.pending = 0
    and ledger.invalid_review = 0
    and (ledger.last_review is null or ledger.last_review < proof.verified_at)
    and (ledger.last_dispatch is null or ledger.last_dispatch <= checked_at - interval '15 seconds');
$$;

-- Exactly one RPC signature. The old caller can still record accepted replies
-- during rollout or rollback. It cannot mark unverified usage as reviewed.
drop function public.finish_safe_ai_pilot(uuid,integer,integer);
create function public.finish_safe_ai_pilot(p_dispatch uuid, p_input_tokens integer, p_output_tokens integer, p_outcome text default 'accepted')
returns boolean
language plpgsql volatile security invoker
set search_path = ''
as $$
begin
  insert into safe_ai_private.pilot_receipt(dispatch_id,input_tokens,output_tokens,outcome)
  select h.dispatch_id,p_input_tokens,p_output_tokens,p_outcome
  from safe_ai_private.pilot_hold h
  where current_user='service_role' and h.dispatch_id=p_dispatch
    and p_input_tokens between 1 and 16384 and p_output_tokens between 1 and 256
    and p_outcome in ('accepted','content_rejected')
    and not exists (select 1 from safe_ai_private.pilot_reconciliation a where a.dispatch_id=h.dispatch_id)
  on conflict do nothing;
  return found;
end;
$$;
revoke all on function public.finish_safe_ai_pilot(uuid,integer,integer,text) from public,anon,authenticated;
grant execute on function public.finish_safe_ai_pilot(uuid,integer,integer,text) to service_role;
