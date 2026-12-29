-- One manually approved grant period. Installation always starts disabled.
-- Never use client input, a historical grant or a provider key limit as a funding observation.
-- The operator first verifies this specific API organization has ONLY promotional
-- credits, no paid billing source or auto-recharge, checks the model rates and key
-- restrictions, and reviews the single pending binding. Then, in a privileged SQL
-- session only, bind :parameters to the real observation (amounts in micro USD):
--
-- insert into visitor_ai.funding
--   (key_hash,org,project,observed_at,credit_end,key_end,free_left,key_left,
--    only_grant,no_card,no_recharge,approved,price_checked,input_nano_per_token,output_nano_per_token)
-- select key_hash,org,project,:verified_at,:grant_cutoff,:key_cutoff,:net_free,:net_key,
--        true,true,true,true,true,:input_nano,:output_nano
-- from visitor_ai.candidate
-- where singleton and key_hash=:reviewed_hash and org=:reviewed_org and project=:reviewed_project;
--
-- This is NOT a live account reader. Before changing billing, adding purchased
-- credits, sharing this grant, or if any eligibility condition becomes uncertain,
-- disable first: update visitor_ai.funding set approved=false where singleton;
-- Subsequent grants and provider monthly resets cannot extend this deployment.
begin;
create schema visitor_ai;
revoke all on schema visitor_ai from public, anon, authenticated, service_role;
create table visitor_ai.candidate (
  singleton boolean primary key default true check(singleton),
  key_hash text not null check(key_hash ~ '^[0-9a-f]{64}$'),
  org text not null check(org ~ '^org-[a-zA-Z0-9]{1,128}$'),
  project text not null check(project ~ '^proj_[a-zA-Z0-9]{1,128}$'),
  staged_at timestamptz not null default pg_catalog.clock_timestamp(),
  unique (key_hash,org,project)
);
create table visitor_ai.funding (
  singleton boolean primary key default true check(singleton),
  key_hash text not null check(key_hash ~ '^[0-9a-f]{64}$'),
  org text not null, project text not null,
  observed_at timestamptz not null, credit_end timestamptz, key_end timestamptz,
  free_left bigint, key_left bigint, -- micro USD net of other commitments
  only_grant boolean, no_card boolean, no_recharge boolean, approved boolean,
  price_checked boolean, model text not null default 'gpt-5.4-nano',
  input_nano_per_token integer, output_nano_per_token integer,
  foreign key (key_hash,org,project) references visitor_ai.candidate(key_hash,org,project)
);
-- The operator can replace the observation, never this lifetime ceiling.
-- Seed once. A missing row must disable reservations, never refill the budget.
create table visitor_ai.allowance (
  singleton boolean primary key default true check(singleton),
  remaining_micro_usd bigint not null check(remaining_micro_usd between 0 and 27990000)
);
insert into visitor_ai.allowance (remaining_micro_usd) values (27990000);
create table visitor_ai.holds (
  dispatch uuid primary key,
  visitor_hash text not null check(visitor_hash ~ '^[0-9a-f]{64}$'),
  network_hash text not null check(network_hash ~ '^[0-9a-f]{64}$'),
  held_at timestamptz not null,
  micro_usd integer not null default 5000 check(micro_usd=5000)
);
create table visitor_ai.receipts (
  dispatch uuid primary key references visitor_ai.holds(dispatch),
  finished_at timestamptz not null,
  input_tokens integer not null check(input_tokens between 1 and 16384),
  output_tokens integer not null check(output_tokens between 1 and 256),
  outcome text not null check(outcome in ('accepted','content_rejected'))
);
alter table visitor_ai.candidate enable row level security;
alter table visitor_ai.funding enable row level security;
alter table visitor_ai.allowance enable row level security;
alter table visitor_ai.holds enable row level security;
alter table visitor_ai.receipts enable row level security;
revoke all on all tables in schema visitor_ai from public, anon, authenticated, service_role;


-- No role outside the owner can mutate funding or access the ledger directly.
-- An invalid observation is distinct from an exhausted valid observation.
create function visitor_ai.available(
  f visitor_ai.funding,p_key text,p_org text,p_project text,t timestamptz
) returns bigint language plpgsql security invoker set search_path='' as $$
begin
  if (f.approved and f.only_grant and f.no_card and f.no_recharge and f.price_checked
    and f.model='gpt-5.4-nano' and f.org=p_org and f.project=p_project and f.key_hash=p_key
    and f.observed_at<=t and f.observed_at>=timestamptz '2026-12-29T00:00:00Z'
    and pg_catalog.isfinite(f.key_end) and pg_catalog.isfinite(f.credit_end)
    and f.key_end>t+interval '30 seconds' and f.credit_end>t+interval '30 seconds'
    and t+interval '30 seconds'<timestamptz '2027-01-02T21:00:00Z'
    and f.free_left between 0 and 28000000 and f.key_left>=0
    and f.input_nano_per_token>0 and f.output_nano_per_token>0
    and (16384::bigint*f.input_nano_per_token+256::bigint*f.output_nano_per_token)*5
        <=5000*1000*4) is not true then return null; end if;
  -- Keep one cent untouched. Never restore previous holds or increase the global cap.
  return least(27990000,greatest(0,f.free_left-10000),f.key_left);
end $$;

create function visitor_ai.check_access(p_key text,p_org text,p_project text)
returns boolean language plpgsql security definer set search_path='' as $$
declare t timestamptz:=pg_catalog.clock_timestamp();
begin
  if (p_key ~ '^[0-9a-f]{64}$' and p_org ~ '^org-[a-zA-Z0-9]{1,128}$'
    and p_project ~ '^proj_[a-zA-Z0-9]{1,128}$'
    and t+interval '30 seconds'<timestamptz '2027-01-02T21:00:00Z') is not true then return false; end if;
  if not exists(select from visitor_ai.candidate where singleton) then
    insert into visitor_ai.candidate(key_hash,org,project) values(p_key,p_org,p_project)
      on conflict do nothing;
    return false;
  end if;
  return exists(select from visitor_ai.funding f join visitor_ai.allowance a using(singleton)
    where visitor_ai.available(f,p_key,p_org,p_project,t)>=5000 and a.remaining_micro_usd>=5000)
    and not exists(select from visitor_ai.holds h left join visitor_ai.receipts r using(dispatch)
        where r.dispatch is null);
end $$;

-- The server validates the signed browser session and hashes it and network
-- separately. Keep no question, answer, IP address, browser ID or key here.
create function visitor_ai.reserve(
  p_dispatch uuid,p_visitor text,p_network text,p_key text,p_org text,p_project text
) returns boolean language plpgsql security definer set search_path='' as $$
declare
  f visitor_ai.funding%rowtype;
  remaining bigint;
  available bigint;
  hold_cost constant bigint := 5000;
  t timestamptz;
  midnight timestamptz;
  spent bigint;
  today bigint;
  personal bigint;
  network_count bigint;
  visitor_last timestamptz;
  pending bigint;
begin
  if p_dispatch is null or p_visitor is null or p_network is null
     or p_visitor !~ '^[0-9a-f]{64}$' or p_network !~ '^[0-9a-f]{64}$' then return false; end if;
  -- The locked singleton serializes the debit across server instances. Readers
  -- and those waiting on a response do not hold this lock over a network call.
  select * into f from visitor_ai.funding where singleton for share nowait;
  if not found then return false; end if;
  select remaining_micro_usd into remaining from visitor_ai.allowance where singleton for update nowait;
  if not found then return false; end if;
  t:=pg_catalog.clock_timestamp();
  midnight:=date_trunc('day',t at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul';
  available:=visitor_ai.available(f,p_key,p_org,p_project,t);
  if available is null then return false; end if;
  available:=least(remaining,available);
  if available<remaining then
    update visitor_ai.allowance set remaining_micro_usd=available where singleton;
  end if;
  if available<hold_cost then return false; end if;
  select coalesce(sum(h.micro_usd),0),coalesce(sum(h.micro_usd) filter(where h.held_at>=midnight),0),
    count(*) filter(where h.held_at>=midnight and h.visitor_hash=p_visitor),
    count(*) filter(where h.held_at>=midnight and h.network_hash=p_network),
    max(h.held_at) filter(where h.visitor_hash=p_visitor),
    count(*) filter(where r.dispatch is null)
    into spent,today,personal,network_count,visitor_last,pending
    from visitor_ai.holds h left join visitor_ai.receipts r using(dispatch);
  -- The next visitor may dispatch immediately after a valid receipt. Failure or
  -- timeout keeps the hold and suspends the entire grant pending operator review.
  if spent+hold_cost>27990000 or today+hold_cost>27990000 or personal>=30 or network_count>=90
    or pending<>0 or visitor_last>t-interval '5 seconds'
    or exists(select from visitor_ai.holds where dispatch=p_dispatch) then return false; end if;
  update visitor_ai.allowance set remaining_micro_usd=available-hold_cost where singleton;
  insert into visitor_ai.holds(dispatch,visitor_hash,network_hash,held_at,micro_usd)
    values(p_dispatch,p_visitor,p_network,t,hold_cost);
  return true;
exception when lock_not_available or unique_violation then return false;
end $$;

create function visitor_ai.finish(p_dispatch uuid,p_input integer,p_output integer,p_outcome text)
returns boolean language plpgsql security definer set search_path='' as $$
declare t timestamptz;
begin
  t:=pg_catalog.clock_timestamp();
  if (p_input between 1 and 16384 and p_output between 1 and 256
    and p_outcome in ('accepted','content_rejected')) is not true then return false; end if;
  insert into visitor_ai.receipts(dispatch,finished_at,input_tokens,output_tokens,outcome)
    select dispatch,t,p_input,p_output,p_outcome from visitor_ai.holds
    where dispatch=p_dispatch and held_at<=t and held_at>t-interval '20 seconds'
    on conflict do nothing;
  return found;
end $$;


-- Narrow Data API surface. This anonymous-site ledger is never called under a
-- visitor JWT. Only the server role has schema USAGE and execute on these RPCs.
create function public.check_visitor_ai(p_key text,p_org text,p_project text)
returns boolean language sql security invoker set search_path='' as $$
  select visitor_ai.check_access($1,$2,$3)
$$;
create function public.reserve_visitor_ai(
  p_dispatch uuid,p_visitor text,p_network text,p_key text,p_org text,p_project text
) returns boolean language sql security invoker set search_path='' as $$
  select visitor_ai.reserve($1,$2,$3,$4,$5,$6)
$$;
create function public.finish_visitor_ai(p_dispatch uuid,p_input integer,p_output integer,p_outcome text)
returns boolean language sql security invoker set search_path='' as $$
  select visitor_ai.finish($1,$2,$3,$4)
$$;
revoke all on all functions in schema visitor_ai from public,anon,authenticated,service_role;
revoke all on function public.check_visitor_ai(text,text,text),
  public.reserve_visitor_ai(uuid,text,text,text,text,text),
  public.finish_visitor_ai(uuid,integer,integer,text) from public,anon,authenticated,service_role;
grant usage on schema visitor_ai to service_role;
grant execute on function visitor_ai.check_access(text,text,text),
  visitor_ai.reserve(uuid,text,text,text,text,text),visitor_ai.finish(uuid,integer,integer,text),
  public.check_visitor_ai(text,text,text),public.reserve_visitor_ai(uuid,text,text,text,text,text),
  public.finish_visitor_ai(uuid,integer,integer,text) to service_role;
commit;
