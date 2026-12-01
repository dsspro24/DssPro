create extension if not exists pgtap with schema extensions;

begin;

insert into auth.users (id, aud, role, email)
values ('99000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'paid-seat-employee@example.test');

insert into public.profiles (id, full_name, account_type)
values ('99000000-0000-4000-8000-000000000001', 'Paid Seat Employee', 'employee')
on conflict (id) do update set account_type = excluded.account_type;

insert into public.organizations (id, name, created_by)
values ('99000000-0000-4000-8000-000000000010', 'Paid Seat Test', '99000000-0000-4000-8000-000000000001');

insert into public.workspace_subscriptions (
  organization_id, plan_code, plan_name, status, amount_cents, starts_at, ends_at, payment_status, created_at
)
values
  ('99000000-0000-4000-8000-000000000010', 'up_to_20', 'Iki 20 darbuotojų', 'active', 2999, now() - interval '1 day', now() + interval '30 days', 'paid', now() - interval '1 day'),
  (
    '99000000-0000-4000-8000-000000000010',
    'up_to_50',
    'Iki 50 darbuotojų',
    'active',
    4999,
    now(),
    now() + interval '30 days',
    'pending',
    now()
  );

update public.workspace_subscriptions
set order_code = 'DSS-seat-test',
    preinvoice_data = jsonb_build_object(
      'planChange', true,
      'dueDate', now() + interval '5 days'
    )
where organization_id = '99000000-0000-4000-8000-000000000010'
  and plan_code = 'up_to_50';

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

select plan(7);

select ok(
  public.has_employee_subscription_seat('99000000-0000-4000-8000-000000000010', 'emp-paid-seat-01'),
  'the oldest invited employee has a seat during the temporary plan upgrade'
);
select ok(
  public.has_employee_subscription_seat('99000000-0000-4000-8000-000000000010', 'emp-paid-seat-21'),
  'the extra employee can use the seat during the five-day upgrade window'
);

update public.workspace_subscriptions
set preinvoice_data = jsonb_set(preinvoice_data, '{dueDate}', to_jsonb(now() - interval '1 minute'))
where organization_id = '99000000-0000-4000-8000-000000000010'
  and plan_code = 'up_to_50';

select ok(
  not public.has_employee_subscription_seat('99000000-0000-4000-8000-000000000010', 'emp-paid-seat-21'),
  'the newest employee loses the seat when the unpaid upgrade expires'
);
select ok(
  public.has_employee_subscription_seat('99000000-0000-4000-8000-000000000010', 'emp-paid-seat-20'),
  'employees within the previously paid limit keep their seats'
);

select set_config('request.jwt.claim.sub', '99000000-0000-4000-8000-000000000001', true);
select is(
  jsonb_array_length(public.get_employee_organizations()),
  0,
  'an employee whose seat is above the restored plan cannot load the company'
);
select throws_ok(
  $$select public.set_employee_organization('99000000-0000-4000-8000-000000000010')$$,
  'P0001',
  'Employee does not have an active subscription seat for this organization',
  'an employee cannot switch into an organization without a paid seat'
);

update public.workspace_subscriptions
set payment_status = 'paid'
where organization_id = '99000000-0000-4000-8000-000000000010'
  and plan_code = 'up_to_50';

select ok(
  public.has_employee_subscription_seat('99000000-0000-4000-8000-000000000010', 'emp-paid-seat-21'),
  'confirming payment restores the extra employee seat'
);

select * from finish();
rollback;
