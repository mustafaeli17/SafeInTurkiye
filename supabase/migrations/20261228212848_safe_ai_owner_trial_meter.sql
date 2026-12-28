-- Owner-approved pilot. This creates only an empty ledger, never a funding proof.
-- One production database must serve all workers. Do not expose safe_ai_private
-- through the Data API. Do not clone or restore this ledger into an active pilot.
-- An independent verifier must bind approval, pricing, free balance and payment
-- blocks to this exact organization, project, model and NEW restricted production
-- key. Its provider-enforced remaining hard cap must be proven for that same key.
-- A budget alert, shared project limit or old local key cannot qualify. No paid
-- renewal is allowed. A new free grant cannot extend this pilot's dates or quota.
-- Store only the lowercase SHA-256 hex fingerprint of the exact key bytes. The
-- server computes the matching digest from the key used for the provider call.
-- Without independent evidence and explicit approval leave the table empty.
-- Both effective end times must be clipped to the earlier of the verified end
-- and 2027-01-03 00:00 in Istanbul. An earlier expiry always wins.

create schema safe_ai_private;
revoke all on schema safe_ai_private from public, anon, authenticated, service_role;
grant usage on schema safe_ai_private to service_role;

-- A verified owner preflight can pin the first production binding, but cannot
-- attach financial evidence. The operator must independently verify the grant,
-- key identity and hard limit before approving this exact binding.
create table safe_ai_private.pilot_binding (
  singleton boolean primary key check (singleton),
  owner_id uuid not null,
  org text collate "C" not null check (org ~ '^org-[A-Za-z0-9]{1,128}$'),
  project text collate "C" not null check (project ~ '^proj_[A-Za-z0-9]{1,128}$'),
  key_fingerprint text collate "C" not null check (key_fingerprint ~ '^[0-9a-f]{64}$'),
  observed_at timestamptz not null default pg_catalog.clock_timestamp()
);
alter table safe_ai_private.pilot_binding enable row level security;
revoke all on safe_ai_private.pilot_binding from public, anon, authenticated, service_role;
grant insert on safe_ai_private.pilot_binding to service_role;

create table safe_ai_private.pilot_proof (
  singleton boolean primary key check (singleton),
  owner_id uuid not null,
  org text collate "C" not null check (org ~ '^org-[A-Za-z0-9]{1,128}$'),
  project text collate "C" not null check (project ~ '^proj_[A-Za-z0-9]{1,128}$'),
  key_fingerprint text collate "C" not null check (key_fingerprint ~ '^[0-9a-f]{64}$'),
  new_dedicated_production_key_verified boolean not null,
  environment text not null,
  model text not null,
  production_approved boolean not null,
  approved_calls integer not null,
  approved_micro_usd integer not null,
  approval_ends_at timestamptz not null,
  business_free_only boolean not null,
  card_charges_blocked boolean not null,
  auto_recharge_disabled boolean not null,
  paid_renewal_disabled boolean not null,
  fees_blocked boolean not null,
  provider_key_hard_cap_verified boolean not null,
  provider_key_hard_cap_micro_usd integer not null,
  verified_cost_with_margin_micro_usd integer not null,
  free_credit_micro_usd bigint not null,
  credit_ends_at timestamptz not null,
  verified_at timestamptz not null,
  proof_expires_at timestamptz not null
);

-- Append only. The global slot number is independent of the worker or key.
-- Missing acknowledgement (timeout, 429, malformed result) prevents any
-- further dispatch, even if a different worker receives a subsequent request.
create table safe_ai_private.pilot_hold (
  slot integer primary key check (slot between 1 and 8),
  dispatch_id uuid unique not null,
  reserved_at timestamptz not null,
  micro_usd integer not null check (micro_usd = 5000)
);
create table safe_ai_private.pilot_receipt (
  dispatch_id uuid primary key references safe_ai_private.pilot_hold(dispatch_id),
  input_tokens integer not null check(input_tokens between 1 and 16384),
  output_tokens integer not null check(output_tokens between 1 and 256)
);

alter table safe_ai_private.pilot_proof enable row level security;
alter table safe_ai_private.pilot_hold enable row level security;
alter table safe_ai_private.pilot_receipt enable row level security;
revoke all on safe_ai_private.pilot_proof, safe_ai_private.pilot_hold, safe_ai_private.pilot_receipt
  from public, anon, authenticated, service_role;
grant select on safe_ai_private.pilot_proof to service_role;
grant select,insert on safe_ai_private.pilot_hold, safe_ai_private.pilot_receipt to service_role;

-- Private helper, not a PostgREST endpoint. Both public RPCs use DB time.
create function safe_ai_private.next_slot(p_owner uuid, p_cost_micro_usd integer, p_org text, p_project text, p_key_fingerprint text, checked_at timestamptz)
returns integer
language sql stable security invoker
set search_path = ''
as $$
  with ledger as (
    select count(*)::integer as spent, max(h.reserved_at) as last_dispatch,
      count(*) filter (where r.dispatch_id is null) as pending
    from safe_ai_private.pilot_hold h
    left join safe_ai_private.pilot_receipt r using(dispatch_id)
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
    and (ledger.last_dispatch is null or ledger.last_dispatch <= checked_at - interval '15 seconds');
$$;
revoke all on function safe_ai_private.next_slot(uuid, integer, text, text, text, timestamptz) from public, anon, authenticated, service_role;
grant execute on function safe_ai_private.next_slot(uuid, integer, text, text, text, timestamptz) to service_role;

create function public.check_safe_ai_pilot(p_owner uuid, p_cost_micro_usd integer, p_org text, p_project text, p_key_fingerprint text)
returns boolean
language plpgsql volatile security invoker
set search_path = ''
as $$
begin
  if current_user <> 'service_role' or p_cost_micro_usd is distinct from 5000 or p_owner is null
    or p_org is null or p_project is null or p_key_fingerprint is null
    or pg_catalog.clock_timestamp() >= timestamptz '2027-01-02T21:00:00Z' then
    return false;
  end if;
  insert into safe_ai_private.pilot_binding(singleton,owner_id,org,project,key_fingerprint)
    values(true,p_owner,p_org,p_project,p_key_fingerprint)
    on conflict do nothing;
  return safe_ai_private.next_slot(p_owner,p_cost_micro_usd,p_org,p_project,p_key_fingerprint,pg_catalog.clock_timestamp()) is not null;
end;
$$;
revoke all on function public.check_safe_ai_pilot(uuid, integer, text, text, text) from public, anon, authenticated, service_role;
grant execute on function public.check_safe_ai_pilot(uuid, integer, text, text, text) to service_role;

create function public.reserve_safe_ai_pilot(p_owner uuid, p_cost_micro_usd integer, p_org text, p_project text, p_key_fingerprint text, p_dispatch uuid)
returns boolean
language plpgsql volatile security invoker
set search_path = ''
as $$
declare
  checked_at constant timestamptz := pg_catalog.clock_timestamp();
  proposed integer;
begin
  proposed := safe_ai_private.next_slot(p_owner,p_cost_micro_usd,p_org,p_project,p_key_fingerprint,checked_at);
  if proposed is null or p_dispatch is null then return false; end if;
  -- Concurrent workers seeing the same snapshot contend for the same PK.
  -- No retry at another slot and no refund if transmission is uncertain.
  insert into safe_ai_private.pilot_hold(slot,dispatch_id,reserved_at,micro_usd)
  values(proposed,p_dispatch,checked_at,p_cost_micro_usd)
  on conflict do nothing;
  return found;
end;
$$;
revoke all on function public.reserve_safe_ai_pilot(uuid, integer, text, text, text, uuid) from public, anon, authenticated, service_role;
grant execute on function public.reserve_safe_ai_pilot(uuid, integer, text, text, text, uuid) to service_role;

create function public.finish_safe_ai_pilot(p_dispatch uuid, p_input_tokens integer, p_output_tokens integer)
returns boolean
language plpgsql volatile security invoker
set search_path = ''
as $$
begin
  insert into safe_ai_private.pilot_receipt(dispatch_id,input_tokens,output_tokens)
  select dispatch_id,p_input_tokens,p_output_tokens from safe_ai_private.pilot_hold
  where current_user='service_role' and dispatch_id=p_dispatch
    and p_input_tokens between 1 and 16384 and p_output_tokens between 1 and 256
  on conflict do nothing;
  return found;
end;
$$;
revoke all on function public.finish_safe_ai_pilot(uuid, integer, integer) from public, anon, authenticated, service_role;
grant execute on function public.finish_safe_ai_pilot(uuid, integer, integer) to service_role;
