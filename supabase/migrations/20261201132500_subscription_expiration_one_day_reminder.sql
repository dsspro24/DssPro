alter table public.workspace_subscriptions
  add column if not exists expiration_reminder_one_day_sent_at timestamptz;

create index if not exists workspace_subscriptions_active_ends_at_idx
  on public.workspace_subscriptions (ends_at)
  where status = 'active';

create or replace function public.reset_subscription_expiration_reminder_on_period_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.ends_at is distinct from old.ends_at then
    new.expiration_reminder_claimed_at := null;
    new.expiration_reminder_sent_at := null;
    new.expiration_reminder_one_day_sent_at := null;
  end if;
  return new;
end;
$$;

drop function if exists public.claim_subscription_expiration_reminders();

create function public.claim_subscription_expiration_reminders()
returns table (
  subscription_id uuid,
  organization_id uuid,
  organization_name text,
  ends_at timestamptz,
  reminder_days_before integer,
  manager_name text,
  manager_email text
)
language sql
security definer
set search_path = ''
as $$
  with three_day_due as (
    select subscription.id, 3::integer as reminder_days_before
    from public.workspace_subscriptions as subscription
    where subscription.status = 'active'
      and (
        subscription.payment_status = 'paid'
        or subscription.manual_access_override
        or subscription.preinvoice_data ->> 'initialTrialAccess' = 'true'
      )
      and subscription.ends_at >= now() + interval '72 hours'
      and subscription.ends_at < now() + interval '73 hours'
      and subscription.expiration_reminder_sent_at is null
      and (
        subscription.expiration_reminder_claimed_at is null
        or subscription.expiration_reminder_claimed_at < now() - interval '30 minutes'
      )
    order by subscription.ends_at
    for update of subscription skip locked
  ),
  one_day_due as (
    select subscription.id, 1::integer as reminder_days_before
    from public.workspace_subscriptions as subscription
    where subscription.status = 'active'
      and (
        subscription.payment_status = 'paid'
        or subscription.manual_access_override
        or subscription.preinvoice_data ->> 'initialTrialAccess' = 'true'
      )
      and subscription.ends_at >= now() + interval '24 hours'
      and subscription.ends_at < now() + interval '25 hours'
      and subscription.expiration_reminder_one_day_sent_at is null
      and (
        subscription.expiration_reminder_claimed_at is null
        or subscription.expiration_reminder_claimed_at < now() - interval '30 minutes'
      )
    order by subscription.ends_at
    for update of subscription skip locked
  ),
  due_subscriptions as materialized (
    select * from three_day_due
    union all
    select * from one_day_due
  ),
  claimed_subscriptions as (
    update public.workspace_subscriptions as subscription
    set expiration_reminder_claimed_at = now()
    from due_subscriptions as due
    where subscription.id = due.id
    returning subscription.id, subscription.organization_id, subscription.ends_at
  )
  select
    subscription.id,
    organization.id,
    organization.name,
    subscription.ends_at,
    due.reminder_days_before,
    coalesce(nullif(profile.full_name, ''), split_part(manager.email, '@', 1)),
    manager.email
  from claimed_subscriptions as subscription
  join due_subscriptions as due
    on due.id = subscription.id
  join public.organizations as organization
    on organization.id = subscription.organization_id
  join public.organization_memberships as membership
    on membership.organization_id = organization.id
    and membership.role = 'manager'
  join auth.users as manager
    on manager.id = membership.user_id
  left join public.profiles as profile
    on profile.id = manager.id
  where nullif(manager.email, '') is not null;
$$;

drop function if exists public.finish_subscription_expiration_reminder(uuid, boolean);
drop function if exists public.finish_subscription_expiration_reminder(uuid, integer, boolean);

create function public.finish_subscription_expiration_reminder(
  input_subscription_id uuid,
  input_days_before integer,
  input_sent boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required';
  end if;

  if input_days_before is null or input_days_before not in (1, 3) then
    raise exception 'Unsupported expiration reminder timing';
  end if;

  update public.workspace_subscriptions as subscription
  set expiration_reminder_sent_at = case
        when input_sent and input_days_before = 3 then now()
        else subscription.expiration_reminder_sent_at
      end,
      expiration_reminder_one_day_sent_at = case
        when input_sent and input_days_before = 1 then now()
        else subscription.expiration_reminder_one_day_sent_at
      end,
      expiration_reminder_claimed_at = null
  where subscription.id = input_subscription_id;
end;
$$;

revoke all on function public.claim_subscription_expiration_reminders() from public, anon, authenticated;
revoke all on function public.finish_subscription_expiration_reminder(uuid, integer, boolean) from public, anon, authenticated;
grant execute on function public.claim_subscription_expiration_reminders() to service_role;
grant execute on function public.finish_subscription_expiration_reminder(uuid, integer, boolean) to service_role;

notify pgrst, 'reload schema';
