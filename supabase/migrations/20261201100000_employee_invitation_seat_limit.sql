create or replace function public.guard_workspace_subscription_access()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  active_subscription public.workspace_subscriptions%rowtype;
  employee_limit integer;
  employee_seat_count integer;
  previous_employee_seat_count integer := 0;
begin
  if public.is_creator() then return new; end if;

  select * into active_subscription
  from public.workspace_subscriptions
  where organization_id = new.organization_id
    and (
      manual_access_override
      or not (preinvoice_data ->> 'renewal' = 'true' and payment_status = 'pending')
    )
    and (
      manual_access_override
      or not (
        preinvoice_data ->> 'planChange' = 'true'
        and payment_status = 'pending'
        and (preinvoice_data ->> 'dueDate')::timestamptz < now()
      )
    )
  order by case
      when status = 'active' and (ends_at is null or ends_at >= now()) then 0
      else 1
    end,
    manual_access_override desc,
    created_at desc,
    id desc
  limit 1;
  if not found then raise exception 'Place a subscription order before changing workspace data'; end if;

  if active_subscription.status = 'pending' then
    if active_subscription.order_code is null then
      raise exception 'Place a subscription order before changing workspace data';
    end if;
    raise exception 'Workspace changes require confirmed subscription payment';
  end if;
  if active_subscription.status = 'active'
    and active_subscription.payment_status = 'pending'
    and active_subscription.order_code is not null
    and not active_subscription.manual_access_override
    and active_subscription.preinvoice_data ->> 'initialTrialAccess' is distinct from 'true'
    and active_subscription.preinvoice_data ->> 'planChange' is distinct from 'true'
    and active_subscription.preinvoice_data ->> 'individualPlan' is distinct from 'true' then
    raise exception 'Workspace changes require confirmed subscription payment';
  end if;
  if active_subscription.status in ('active', 'expired', 'canceled')
    and active_subscription.ends_at is not null
    and active_subscription.ends_at < now() then
    raise exception 'Workspace is read-only after subscription expiry';
  end if;
  if active_subscription.status in ('expired', 'canceled') and active_subscription.ends_at is null then
    raise exception 'Workspace has no active subscription';
  end if;

  if active_subscription.status in ('pending', 'active')
    and (active_subscription.ends_at is null or active_subscription.ends_at >= now()) then
    select coalesce(plan.employee_limit, 200) into employee_limit
    from public.subscription_plans as plan
    where plan.code = active_subscription.plan_code;
    employee_limit := coalesce(employee_limit, 200);
    select count(*) into employee_seat_count
    from jsonb_array_elements(coalesce(new.data -> 'employees', '[]'::jsonb)) as employee(value)
    where employee.value ->> 'orgId' = new.organization_id::text
      and coalesce(employee.value ->> 'archivedAt', '') = ''
      and coalesce(employee.value ->> 'status', '') <> 'Archyvuotas';
    if tg_op = 'UPDATE' then
      select count(*) into previous_employee_seat_count
      from jsonb_array_elements(coalesce(old.data -> 'employees', '[]'::jsonb)) as employee(value)
      where employee.value ->> 'orgId' = new.organization_id::text
        and coalesce(employee.value ->> 'archivedAt', '') = ''
        and coalesce(employee.value ->> 'status', '') <> 'Archyvuotas';
    end if;
    if employee_seat_count > employee_limit
      and (tg_op = 'INSERT' or employee_seat_count > previous_employee_seat_count) then
      raise exception 'The employee limit for this plan has been exceeded';
    end if;
  end if;

  return new;
end;
$$;

create or replace function public.guard_subscription_plan_organization()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  plan_organization_id uuid;
  plan_employee_limit integer;
  employee_seat_count integer;
begin
  select plan.organization_id, coalesce(plan.employee_limit, 200)
    into plan_organization_id, plan_employee_limit
  from public.subscription_plans as plan
  where plan.code = new.plan_code;
  if not found then raise exception 'Subscription plan not found'; end if;
  if plan_organization_id is not null
    and plan_organization_id <> new.organization_id then
    raise exception 'This subscription plan belongs to another organization';
  end if;

  select count(*) into employee_seat_count
  from public.organization_data as workspace
  cross join lateral jsonb_array_elements(coalesce(workspace.data -> 'employees', '[]'::jsonb)) as employee(value)
  where workspace.organization_id = new.organization_id
    and coalesce(employee.value ->> 'archivedAt', '') = ''
    and coalesce(employee.value ->> 'status', '') <> 'Archyvuotas';
  if employee_seat_count > plan_employee_limit then
    raise exception 'The employee limit for this plan has been exceeded';
  end if;

  return new;
end;
$$;
