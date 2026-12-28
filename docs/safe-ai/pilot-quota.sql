-- REVIEW ONLY. No migration, funding proof, grant of credit or live test is issued here.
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
begin;

create schema safe_ai_private;
revoke all on schema safe_ai_private from public, anon, authenticated, service_role;
grant usage on schema safe_ai_private to service_role;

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

-- The single possible primary key is global, including across owner changes.
-- No refund or release on timeout, delivery failure, restart or retry.
create table safe_ai_private.pilot_hold (
  singleton boolean primary key check (singleton),
  reserved_at timestamptz not null,
  micro_usd integer not null check (micro_usd = 5000)
);

alter table safe_ai_private.pilot_proof enable row level security;
alter table safe_ai_private.pilot_hold enable row level security;
revoke all on safe_ai_private.pilot_proof, safe_ai_private.pilot_hold
  from public, anon, authenticated, service_role;
-- The server's BYPASSRLS role can only read the attestation and burn a slot.
-- No API role can create or refresh proof, release the hold or truncate the ledger.
grant select on safe_ai_private.pilot_proof to service_role;
grant insert on safe_ai_private.pilot_hold to service_role;

create function public.reserve_safe_ai_pilot(
  p_owner uuid, p_cost_micro_usd integer, p_org text, p_project text, p_key_fingerprint text
)
returns boolean
language plpgsql volatile security invoker
set search_path = ''
as $$
declare
  checked_at constant timestamptz := pg_catalog.clock_timestamp();
  cutoff constant timestamptz := timestamptz '2027-01-02T21:00:00Z';
begin
  if current_user <> 'service_role' or p_owner is null
     or p_cost_micro_usd is distinct from 5000 then
    return false;
  end if;

  -- The server must reject slow or ambiguous RPC responses (>= 3 seconds)
  -- and may dispatch exactly once only after the committed RPC returns true.
  insert into safe_ai_private.pilot_hold (singleton, reserved_at, micro_usd)
  select true, checked_at, p_cost_micro_usd
  from safe_ai_private.pilot_proof as proof
  where proof.owner_id = p_owner
    and proof.org = p_org
    and proof.project = p_project
    and proof.key_fingerprint = p_key_fingerprint
    and proof.new_dedicated_production_key_verified
    and proof.environment = 'production'
    and proof.model = 'gpt-5.4-nano'
    and proof.production_approved
    and proof.approved_calls = 1
    and proof.approved_micro_usd = p_cost_micro_usd
    and proof.business_free_only
    and proof.card_charges_blocked
    and proof.auto_recharge_disabled
    and proof.paid_renewal_disabled
    and proof.fees_blocked
    and proof.provider_key_hard_cap_verified
    and proof.provider_key_hard_cap_micro_usd between proof.verified_cost_with_margin_micro_usd and p_cost_micro_usd
    -- ceil((16384 input * 0.20 + 256 output * 1.25) * 1.25) in micro-USD.
    -- Never accept a verifier that understates the conservative cost floor.
    and proof.verified_cost_with_margin_micro_usd between 4496 and p_cost_micro_usd
    and proof.free_credit_micro_usd >= p_cost_micro_usd
    and proof.verified_at <= checked_at
    and proof.proof_expires_at <= proof.verified_at + interval '15 seconds'
    and proof.proof_expires_at > checked_at + interval '3 seconds'
    and proof.approval_ends_at > checked_at + interval '15 seconds'
    and proof.approval_ends_at <= cutoff
    and proof.credit_ends_at > checked_at + interval '15 seconds'
    and proof.credit_ends_at <= cutoff
  on conflict do nothing;
  return found;
end;
$$;

revoke all on function public.reserve_safe_ai_pilot(uuid, integer, text, text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.reserve_safe_ai_pilot(uuid, integer, text, text, text) to service_role;
commit;
