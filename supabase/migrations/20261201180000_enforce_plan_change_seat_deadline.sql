create or replace function public.has_employee_subscription_seat(
  input_organization_id uuid,
  input_employee_id text
)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  employee_limit integer;
  employee_seat_number bigint;
begin
  select coalesce(plan.employee_limit, 200)
    into employee_limit
  from public.workspace_subscriptions as subscription
  join public.subscription_plans as plan on plan.code = subscription.plan_code
  where subscription.organization_id = input_organization_id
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

  if not found then return false; end if;

  select ranked.seat_number
    into employee_seat_number
  from (
    select employee.employee_id,
      row_number() over (
        order by coalesce(employee.invited_at, employee.created_at), employee.created_at, employee.employee_id
      ) as seat_number
    from public.organization_employees as employee
    where employee.organization_id = input_organization_id
      and employee.archived_at is null
      and employee.status <> 'Archyvuotas'
  ) as ranked
  where ranked.employee_id = input_employee_id;

  return found and employee_seat_number <= employee_limit;
end;
$$;
