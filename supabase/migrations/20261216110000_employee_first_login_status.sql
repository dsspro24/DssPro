create or replace function public.get_employee_login_statuses(input_organization_id uuid)
returns table(employee_id text, has_logged_in boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.can_manage_organization(input_organization_id) then
    raise exception 'Organization management access required';
  end if;

  return query
    select employee.employee_id,
      coalesce(auth_user.last_sign_in_at is not null, false) as has_logged_in
    from public.organization_employees as employee
    left join auth.users as auth_user on auth_user.id = employee.auth_user_id
    where employee.organization_id = input_organization_id;
end;
$$;

revoke all on function public.get_employee_login_statuses(uuid) from public, anon;
grant execute on function public.get_employee_login_statuses(uuid) to authenticated;
