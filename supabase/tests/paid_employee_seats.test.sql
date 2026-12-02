create extension if not exists pgtap with schema extensions;

begin;

create temporary table paid_employee_seat_test_output (
  test_order integer not null,
  tap_output text not null
) on commit drop;

insert into auth.users (id, aud, role, email)
values ('99000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'paid-seat-employee@example.test');

insert into public.profiles (id, full_name, account_type)
values ('99000000-0000-4000-8000-000000000001', 'Paid Seat Employee', 'employee')
on conflict (id) do update set account_type = excluded.account_type;

insert into public.organizations (id, name, created_by)
values ('99000000-0000-4000-8000-000000000010', 'Paid Seat Test', '99000000-0000-4000-8000-000000000001');

insert into public.workspace_subscriptions (
  organization_id, plan_code, plan_name, status, amount_cents, starts_at, ends_at,
  payment_status, created_at, manual_access_override
)
values
  ('99000000-0000-4000-8000-000000000010', 'up_to_20', 'Iki 20 darbuotojų', 'active', 2999, now() - interval '1 day', now() + interval '30 days', 'paid', now() - interval '1 day', true),
  (
    '99000000-0000-4000-8000-000000000010',
    'up_to_50',
    'Iki 50 darbuotojų',
    'active',
    4999,
    now(),
    now() + interval '30 days',
    'pending',
    now(),
    false
  );

update public.workspace_subscriptions
set order_code = 'DSS-seat-test',
    preinvoice_data = jsonb_build_object(
      'planChange', true,
      'dueDate', now() + interval '5 days'
    )
where organization_id = '99000000-0000-4000-8000-000000000010'
  and plan_code = 'up_to_50';

create temporary table paid_employee_seat_test_selected_subscription on commit drop as
select
  subscription.plan_code,
  subscription.payment_status,
  subscription.manual_access_override,
  subscription.preinvoice_data
from public.workspace_subscriptions as subscription
where subscription.organization_id = '99000000-0000-4000-8000-000000000010'
  and subscription.status = 'active'
  and (subscription.starts_at is null or subscription.starts_at <= now())
  and (subscription.ends_at is null or subscription.ends_at > now())
  and (
    subscription.manual_access_override
    or not (
      subscription.preinvoice_data ->> 'renewal' = 'true'
      and subscription.payment_status = 'pending'
    )
  )
  and (
    subscription.manual_access_override
    or not (
      subscription.preinvoice_data ->> 'planChange' = 'true'
      and subscription.payment_status = 'pending'
      and coalesce(
        nullif(subscription.preinvoice_data ->> 'dueDate', '')::timestamptz,
        '-infinity'::timestamptz
      ) <= now()
    )
  )
order by
  case
    when subscription.preinvoice_data ->> 'planChange' = 'true'
      and subscription.payment_status = 'paid'
    then 0
    when subscription.preinvoice_data ->> 'planChange' = 'true'
      and subscription.payment_status = 'pending'
      and nullif(subscription.preinvoice_data ->> 'dueDate', '')::timestamptz > now()
    then 0
    else 1
  end,
  subscription.manual_access_override desc,
  subscription.created_at desc,
  subscription.id desc
limit 1;

insert into public.organization_employees (
  employee_id, organization_id, auth_user_id, full_name, email, status, invited_at
)
select
  'emp-paid-seat-' || seat.number,
  '99000000-0000-4000-8000-000000000010',
  case when seat.number = 21 then '99000000-0000-4000-8000-000000000001'::uuid else null end,
  'Paid Seat Employee ' || seat.number,
  'paid-seat-' || seat.number || '@example.test',
  'Aktyvus',
  now() - interval '30 days' + make_interval(mins => seat.number)
from generate_series(1, 21) as seat(number);

insert into public.organization_memberships (organization_id, user_id, role, employee_id)
values (
  '99000000-0000-4000-8000-000000000010',
  '99000000-0000-4000-8000-000000000001',
  'employee',
  'emp-paid-seat-21'
);

insert into public.employee_organization_access (organization_id, user_id, employee_id)
values (
  '99000000-0000-4000-8000-000000000010',
  '99000000-0000-4000-8000-000000000001',
  'emp-paid-seat-21'
);

insert into paid_employee_seat_test_output
select 9, coalesce(
  format(
    'DEBUG: selected_plan=%s; employee_limit=%s; payment_status=%s; manual_override=%s; due_date=%s; pending_plan=%s; pending_status=%s; pending_due_date=%s; seat_21=%s',
    selected_subscription.plan_code,
    plan.employee_limit,
    selected_subscription.payment_status,
    selected_subscription.manual_access_override,
    selected_subscription.preinvoice_data ->> 'dueDate',
    pending_subscription.plan_code,
    pending_subscription.payment_status,
    pending_subscription.preinvoice_data ->> 'dueDate',
    public.has_employee_subscription_seat(
      '99000000-0000-4000-8000-000000000010',
      'emp-paid-seat-21'
    )
  ),
  'DEBUG: no eligible subscription row'
)
from (select 1) as seed
left join paid_employee_seat_test_selected_subscription as selected_subscription on true
left join public.subscription_plans as plan on plan.code = selected_subscription.plan_code
left join public.workspace_subscriptions as pending_subscription
  on pending_subscription.organization_id = '99000000-0000-4000-8000-000000000010'
  and pending_subscription.plan_code = 'up_to_50';

insert into paid_employee_seat_test_output
values (0, plan(8));

insert into paid_employee_seat_test_output
select 1, ok(
  public.has_employee_subscription_seat('99000000-0000-4000-8000-000000000010', 'emp-paid-seat-1'),
  'the oldest invited employee has a seat during the temporary plan upgrade'
);
insert into paid_employee_seat_test_output
select 2, is(
  (select plan_code from paid_employee_seat_test_selected_subscription),
  'up_to_50',
  'the pending plan change is selected before the paid manual override'
);
insert into paid_employee_seat_test_output
select 3, ok(
  public.has_employee_subscription_seat('99000000-0000-4000-8000-000000000010', 'emp-paid-seat-21'),
  'the extra employee can use the seat during the five-day upgrade window'
);

update public.workspace_subscriptions
set preinvoice_data = jsonb_set(preinvoice_data, '{dueDate}', to_jsonb(now() - interval '1 minute'))
where organization_id = '99000000-0000-4000-8000-000000000010'
  and plan_code = 'up_to_50';

insert into paid_employee_seat_test_output
select 4, ok(
  not public.has_employee_subscription_seat('99000000-0000-4000-8000-000000000010', 'emp-paid-seat-21'),
  'the newest employee loses the seat when the unpaid upgrade expires'
);
insert into paid_employee_seat_test_output
select 5, ok(
  public.has_employee_subscription_seat('99000000-0000-4000-8000-000000000010', 'emp-paid-seat-20'),
  'employees within the previously paid limit keep their seats'
);

select set_config('request.jwt.claim.sub', '99000000-0000-4000-8000-000000000001', true);
insert into paid_employee_seat_test_output
select 6, is(
  jsonb_array_length(public.get_employee_organizations()),
  0,
  'an employee whose seat is above the restored plan cannot load the company'
);
insert into paid_employee_seat_test_output
select 7, throws_ok(
  $$select public.set_employee_organization('99000000-0000-4000-8000-000000000010')$$,
  'P0001',
  'Employee does not have an active subscription seat for this organization',
  'an employee cannot switch into an organization without a paid seat'
);

update public.workspace_subscriptions
set payment_status = 'paid'
where organization_id = '99000000-0000-4000-8000-000000000010'
  and plan_code = 'up_to_50';

insert into paid_employee_seat_test_output
select 8, ok(
  public.has_employee_subscription_seat('99000000-0000-4000-8000-000000000010', 'emp-paid-seat-21'),
  'confirming payment restores the extra employee seat'
);

select test_results.tap_output
from (
  select test_order, tap_output
  from paid_employee_seat_test_output
  union all
  select 10, summary.tap_output
  from finish() as summary(tap_output)
) as test_results
order by test_results.test_order;
rollback;
