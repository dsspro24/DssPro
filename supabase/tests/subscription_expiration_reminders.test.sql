create extension if not exists pgtap with schema extensions;

begin;

insert into auth.users (id, aud, role, email, raw_user_meta_data)
values (
  '98000000-0000-4000-8000-000000000004',
  'authenticated',
  'authenticated',
  'subscription-expiration-reminders-test@example.test',
  '{"plan_code":"up_to_20"}'::jsonb
);

insert into public.profiles (id, full_name, account_type)
values ('98000000-0000-4000-8000-000000000004', 'Subscription Reminder Manager', 'manager')
on conflict (id) do update set account_type = excluded.account_type;

select set_config(
  'request.jwt.claims',
  '{"sub":"98000000-0000-4000-8000-000000000004","user_metadata":{"plan_code":"up_to_20"}}',
  true
);
select set_config('request.jwt.claim.sub', '98000000-0000-4000-8000-000000000004', true);
select set_config(
  'test.subscription_expiration_organization_id',
  public.create_organization_with_billing_details(
    'Subscription expiration reminder test',
    null,
    'Test address',
    ''
  )::text,
  true
);

update public.workspace_subscriptions
set status = 'active',
    payment_status = 'paid',
    manual_access_override = false,
    preinvoice_data = '{}'::jsonb,
    ends_at = now() + interval '72 hours 30 minutes'
where organization_id = current_setting('test.subscription_expiration_organization_id')::uuid;

select set_config('request.jwt.claims', '{"role":"service_role"}', true);
select set_config('request.jwt.claim.role', 'service_role', true);
select plan(15);

create temporary table claimed_three_day_reminders on commit drop as
select * from public.claim_subscription_expiration_reminders();

select is(
  (select count(*)::integer from claimed_three_day_reminders),
  1,
  'claims one eligible three-day reminder'
);
select is(
  (select reminder_days_before from claimed_three_day_reminders),
  3,
  'marks the first reminder as three days before expiry'
);
select lives_ok(
  format(
    'select public.finish_subscription_expiration_reminder(%L::uuid, 3, true)',
    (select subscription_id from claimed_three_day_reminders limit 1)
  ),
  'marks a successful three-day reminder as sent'
);
select ok(
  (
    select expiration_reminder_sent_at is not null
    from public.workspace_subscriptions
    where organization_id = current_setting('test.subscription_expiration_organization_id')::uuid
  ),
  'records the three-day sent marker'
);
select ok(
  (
    select expiration_reminder_one_day_sent_at is null
    from public.workspace_subscriptions
    where organization_id = current_setting('test.subscription_expiration_organization_id')::uuid
  ),
  'does not set the one-day marker for a three-day reminder'
);
select is(
  (select count(*)::integer from public.claim_subscription_expiration_reminders()),
  0,
  'does not claim the three-day reminder again after success'
);

update public.workspace_subscriptions
set ends_at = now() + interval '24 hours 30 minutes'
where organization_id = current_setting('test.subscription_expiration_organization_id')::uuid;

select ok(
  (
    select expiration_reminder_sent_at is null
      and expiration_reminder_one_day_sent_at is null
      and expiration_reminder_claimed_at is null
    from public.workspace_subscriptions
    where organization_id = current_setting('test.subscription_expiration_organization_id')::uuid
  ),
  'resets both sent markers when the subscription period changes'
);

create temporary table claimed_one_day_reminders on commit drop as
select * from public.claim_subscription_expiration_reminders();

select is(
  (select count(*)::integer from claimed_one_day_reminders),
  1,
  'claims one eligible one-day reminder'
);
select is(
  (select reminder_days_before from claimed_one_day_reminders),
  1,
  'marks the final reminder as one day before expiry'
);
select lives_ok(
  format(
    'select public.finish_subscription_expiration_reminder(%L::uuid, 1, false)',
    (select subscription_id from claimed_one_day_reminders limit 1)
  ),
  'clears a failed one-day reminder claim for retry'
);
select ok(
  (
    select expiration_reminder_one_day_sent_at is null
      and expiration_reminder_claimed_at is null
    from public.workspace_subscriptions
    where organization_id = current_setting('test.subscription_expiration_organization_id')::uuid
  ),
  'failed one-day delivery remains retryable'
);
select is(
  (select count(*)::integer from public.claim_subscription_expiration_reminders()),
  1,
  'reclaims the one-day reminder after a failed delivery'
);
select lives_ok(
  format(
    'select public.finish_subscription_expiration_reminder(%L::uuid, 1, true)',
    (select subscription_id from claimed_one_day_reminders limit 1)
  ),
  'marks a successful one-day reminder as sent'
);
select ok(
  (
    select expiration_reminder_one_day_sent_at is not null
      and expiration_reminder_sent_at is null
    from public.workspace_subscriptions
    where organization_id = current_setting('test.subscription_expiration_organization_id')::uuid
  ),
  'records only the one-day marker for the final reminder'
);
select is(
  (select count(*)::integer from public.claim_subscription_expiration_reminders()),
  0,
  'does not claim the one-day reminder again after success'
);

rollback;
