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
        and (subscription.preinvoice_data ->> 'dueDate')::timestamptz < now()
      )
    )
  order by subscription.manual_access_override desc, subscription.created_at desc, subscription.id desc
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

revoke all on function public.has_employee_subscription_seat(uuid, text) from public, anon;
grant execute on function public.has_employee_subscription_seat(uuid, text) to authenticated;

create or replace function public.require_current_employee_subscription_seat()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  employee_organization_id uuid;
  employee_id text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  select membership.organization_id, membership.employee_id
    into employee_organization_id, employee_id
  from public.organization_memberships as membership
  where membership.user_id = (select auth.uid())
    and membership.role = 'employee'
    and membership.employee_id is not null
  limit 1;

  if not found then raise exception 'Employee invitation not found'; end if;
  if not public.has_employee_subscription_seat(employee_organization_id, employee_id) then
    raise exception 'This employee seat is not covered by the active subscription';
  end if;
end;
$$;

revoke all on function public.require_current_employee_subscription_seat() from public, anon;
grant execute on function public.require_current_employee_subscription_seat() to authenticated;

do $$
begin
  if to_regprocedure('public.get_employee_aap_issuances_internal()') is null then
    execute 'alter function public.get_employee_aap_issuances() rename to get_employee_aap_issuances_internal';
  end if;
end;
$$;
revoke all on function public.get_employee_aap_issuances_internal() from public, anon, authenticated;
create or replace function public.get_employee_aap_issuances()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_current_employee_subscription_seat();
  return public.get_employee_aap_issuances_internal();
end;
$$;
grant execute on function public.get_employee_aap_issuances() to authenticated;

do $$
begin
  if to_regprocedure('public.get_employee_commission_invitations_internal()') is null then
    execute 'alter function public.get_employee_commission_invitations() rename to get_employee_commission_invitations_internal';
  end if;
end;
$$;
revoke all on function public.get_employee_commission_invitations_internal() from public, anon, authenticated;
create or replace function public.get_employee_commission_invitations()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_current_employee_subscription_seat();
  return public.get_employee_commission_invitations_internal();
end;
$$;
grant execute on function public.get_employee_commission_invitations() to authenticated;

do $$
begin
  if to_regprocedure('public.get_employee_protocol_commission_tasks_internal()') is null then
    execute 'alter function public.get_employee_protocol_commission_tasks() rename to get_employee_protocol_commission_tasks_internal';
  end if;
end;
$$;
revoke all on function public.get_employee_protocol_commission_tasks_internal() from public, anon, authenticated;
create or replace function public.get_employee_protocol_commission_tasks()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_current_employee_subscription_seat();
  return public.get_employee_protocol_commission_tasks_internal();
end;
$$;
grant execute on function public.get_employee_protocol_commission_tasks() to authenticated;

do $$
begin
  if to_regprocedure('public.get_employee_protocol_commission_status_internal()') is null then
    execute 'alter function public.get_employee_protocol_commission_status() rename to get_employee_protocol_commission_status_internal';
  end if;
end;
$$;
revoke all on function public.get_employee_protocol_commission_status_internal() from public, anon, authenticated;
create or replace function public.get_employee_protocol_commission_status()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_current_employee_subscription_seat();
  return public.get_employee_protocol_commission_status_internal();
end;
$$;
grant execute on function public.get_employee_protocol_commission_status() to authenticated;

do $$
begin
  if to_regprocedure('public.get_employee_sequence_number_internal()') is null then
    execute 'alter function public.get_employee_sequence_number() rename to get_employee_sequence_number_internal';
  end if;
end;
$$;
revoke all on function public.get_employee_sequence_number_internal() from public, anon, authenticated;
create or replace function public.get_employee_sequence_number()
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_current_employee_subscription_seat();
  return public.get_employee_sequence_number_internal();
end;
$$;
grant execute on function public.get_employee_sequence_number() to authenticated;

create or replace function public.is_organization_member(
  target_organization_id uuid,
  allowed_roles text[] default array['manager', 'dss_specialist', 'employee']
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (
    public.is_creator()
    and 'manager' = any(coalesce(allowed_roles, array[]::text[]))
  ) or exists (
    select 1
    from public.organization_memberships as membership
    where membership.organization_id = target_organization_id
      and membership.user_id = (select auth.uid())
      and membership.role = any (allowed_roles)
      and (
        membership.role <> 'employee'
        or public.has_employee_subscription_seat(target_organization_id, membership.employee_id)
      )
  );
$$;

revoke all on function public.is_organization_member(uuid, text[]) from public, anon;
grant execute on function public.is_organization_member(uuid, text[]) to authenticated;

create or replace function public.get_employee_organizations()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', organization.id,
    'name', organization.name,
    'companyCode', coalesce(organization.company_code, ''),
    'employeeId', access.employee_id
  ) order by organization.name), '[]'::jsonb)
  into result
  from public.employee_organization_access as access
  join public.organizations as organization on organization.id = access.organization_id
  join public.organization_employees as employee
    on employee.employee_id = access.employee_id
    and employee.organization_id = access.organization_id
  where access.user_id = (select auth.uid())
    and employee.archived_at is null
    and employee.status <> 'Archyvuotas'
    and public.has_employee_subscription_seat(access.organization_id, access.employee_id);

  return result;
end;
$$;

create or replace function public.set_employee_organization(input_organization_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  selected_employee_id text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select access.employee_id into selected_employee_id
  from public.employee_organization_access as access
  where access.user_id = (select auth.uid())
    and access.organization_id = input_organization_id
    and exists (
      select 1
      from public.organization_employees as employee
      where employee.employee_id = access.employee_id
        and employee.organization_id = access.organization_id
        and employee.archived_at is null
        and employee.status <> 'Archyvuotas'
    );

  if not found then
    raise exception 'Employee does not have access to this organization';
  end if;
  if not public.has_employee_subscription_seat(input_organization_id, selected_employee_id) then
    raise exception 'Employee does not have an active subscription seat for this organization';
  end if;

  delete from public.organization_memberships
  where user_id = (select auth.uid()) and role = 'employee';

  insert into public.organization_memberships (organization_id, user_id, role, employee_id)
  values (input_organization_id, (select auth.uid()), 'employee', selected_employee_id);

  return true;
end;
$$;

create or replace function public.get_employee_workspace()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  employee_organization_id uuid;
  employee_id text;
begin
  select membership.organization_id, membership.employee_id
    into employee_organization_id, employee_id
  from public.organization_memberships as membership
  where membership.user_id = (select auth.uid())
    and membership.role = 'employee'
    and membership.employee_id is not null
  limit 1;

  if not found then raise exception 'Employee invitation not found'; end if;
  if not public.has_employee_subscription_seat(employee_organization_id, employee_id) then
    raise exception 'This employee seat is not covered by the active subscription';
  end if;

  return public.get_employee_workspace_internal();
end;
$$;

revoke all on function public.get_employee_workspace() from public, anon;
grant execute on function public.get_employee_workspace() to authenticated;

create or replace function public.guard_employee_subscription_seat_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_organization_id uuid;
  employee_membership public.organization_memberships%rowtype;
begin
  target_organization_id := (to_jsonb(new) ->> 'organization_id')::uuid;
  if target_organization_id is null or auth.uid() is null then return new; end if;

  select * into employee_membership
  from public.organization_memberships as membership
  where membership.organization_id = target_organization_id
    and membership.user_id = (select auth.uid())
    and membership.role = 'employee'
  limit 1;

  if found and not public.has_employee_subscription_seat(
    target_organization_id,
    employee_membership.employee_id
  ) then
    raise exception 'This employee seat is not covered by the active subscription';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_employee_subscription_seat_write() from public, anon, authenticated;

drop trigger if exists guard_employee_subscription_seat_on_workspace on public.organization_data;
create trigger guard_employee_subscription_seat_on_workspace
  before insert or update on public.organization_data
  for each row execute function public.guard_employee_subscription_seat_write();

drop trigger if exists guard_employee_subscription_seat_on_commission_assignment on public.organization_commission_assignments;
create trigger guard_employee_subscription_seat_on_commission_assignment
  before insert or update on public.organization_commission_assignments
  for each row execute function public.guard_employee_subscription_seat_write();

drop trigger if exists guard_employee_subscription_seat_on_commission_signature on public.protocol_commission_signatures;
create trigger guard_employee_subscription_seat_on_commission_signature
  before insert or update on public.protocol_commission_signatures
  for each row execute function public.guard_employee_subscription_seat_write();

drop policy if exists "Employees can read their company access" on public.employee_organization_access;
create policy "Employees can read their company access"
  on public.employee_organization_access for select to authenticated
  using (
    user_id = (select auth.uid())
    and public.has_employee_subscription_seat(organization_id, employee_id)
  );

drop policy if exists "Tenant members can read employees" on public.organization_employees;
create policy "Tenant members can read employees"
  on public.organization_employees for select to authenticated
  using (
    public.is_creator()
    or public.is_organization_member(organization_id, array['manager', 'dss_specialist'])
    or (
      employee_id = (
        select membership.employee_id
        from public.organization_memberships as membership
        where membership.organization_id = organization_employees.organization_id
          and membership.user_id = (select auth.uid())
          and membership.role = 'employee'
      )
      and public.is_organization_member(organization_id, array['employee'])
    )
  );

drop policy if exists "Tenant members can read documents" on public.organization_documents;
create policy "Tenant members can read documents"
  on public.organization_documents for select to authenticated
  using (
    organization_id is null
    or public.is_creator()
    or public.is_organization_member(organization_id, array['manager', 'dss_specialist'])
    or (
      public.is_organization_member(organization_id, array['employee'])
      and exists (
        select 1
        from public.employee_document_assignments as assignment
        join public.organization_memberships as membership
          on membership.organization_id = assignment.organization_id
          and membership.employee_id = assignment.employee_id
        where assignment.organization_id = organization_documents.organization_id
          and assignment.document_id = organization_documents.document_id
          and membership.user_id = (select auth.uid())
          and membership.role = 'employee'
      )
    )
  );

drop policy if exists "Tenant members can read assignments" on public.employee_document_assignments;
create policy "Tenant members can read assignments"
  on public.employee_document_assignments for select to authenticated
  using (
    public.is_creator()
    or public.is_organization_member(organization_id, array['manager', 'dss_specialist'])
    or (
      employee_id = (
        select membership.employee_id
        from public.organization_memberships as membership
        where membership.organization_id = employee_document_assignments.organization_id
          and membership.user_id = (select auth.uid())
          and membership.role = 'employee'
      )
      and public.is_organization_member(organization_id, array['employee'])
    )
  );

drop policy if exists "Tenant members can read test attempts" on public.employee_test_attempts;
create policy "Tenant members can read test attempts"
  on public.employee_test_attempts for select to authenticated
  using (
    public.is_creator()
    or public.is_organization_member(organization_id, array['manager', 'dss_specialist'])
    or (
      employee_id = (
        select membership.employee_id
        from public.organization_memberships as membership
        where membership.organization_id = employee_test_attempts.organization_id
          and membership.user_id = (select auth.uid())
          and membership.role = 'employee'
      )
      and public.is_organization_member(organization_id, array['employee'])
    )
  );

notify pgrst, 'reload schema';

drop policy if exists "Tenant members can read protocol batches" on public.protocol_batches;
create policy "Tenant members can read protocol batches"
  on public.protocol_batches for select to authenticated
  using (
    public.is_creator()
    or public.is_organization_member(organization_id, array['manager', 'dss_specialist'])
    or (
      public.is_organization_member(organization_id, array['employee'])
      and exists (
        select 1
        from public.protocol_batch_employees as participant
        join public.organization_memberships as membership
          on membership.organization_id = participant.organization_id
          and membership.employee_id = participant.employee_id
        where participant.organization_id = protocol_batches.organization_id
          and participant.batch_id = protocol_batches.batch_id
          and membership.user_id = (select auth.uid())
          and membership.role = 'employee'
      )
    )
  );

drop policy if exists "Tenant members can read protocol participants" on public.protocol_batch_employees;
create policy "Tenant members can read protocol participants"
  on public.protocol_batch_employees for select to authenticated
  using (
    public.is_creator()
    or public.is_organization_member(organization_id, array['manager', 'dss_specialist'])
    or (
      employee_id = (
        select membership.employee_id
        from public.organization_memberships as membership
        where membership.organization_id = protocol_batch_employees.organization_id
          and membership.user_id = (select auth.uid())
          and membership.role = 'employee'
      )
      and public.is_organization_member(organization_id, array['employee'])
    )
  );

drop policy if exists "Tenant members can read signatures" on public.document_signatures;
create policy "Tenant members can read signatures"
  on public.document_signatures for select to authenticated
  using (
    public.is_creator()
    or public.is_organization_member(organization_id, array['manager', 'dss_specialist'])
    or (
      employee_id = (
        select membership.employee_id
        from public.organization_memberships as membership
        where membership.organization_id = document_signatures.organization_id
          and membership.user_id = (select auth.uid())
          and membership.role = 'employee'
      )
      and public.is_organization_member(organization_id, array['employee'])
    )
  );

