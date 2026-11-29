-- Sprint 2: business settings (owner-editable), client address, and backup log.
-- Apply with: npx supabase@2.122.0 db push --linked

-- One row of settings the owner edits from the dashboard.
-- Emails and the calendar sync read from here too (phone, terms, buffer).
create table public.business_settings (
  id                 integer primary key default 1 check (id = 1), -- only ever one row
  business_name      text not null default 'Evansville Mobile Car Detailing',
  owner_phone        text,
  owner_email        text,
  cancellation_terms text not null default
    'Appointments more than 7 days away can be cancelled or rescheduled online. Within 7 days, please call us.',
  buffer_minutes     integer not null default 120 check (buffer_minutes between 0 and 480),
  updated_at         timestamptz not null default now()
);
insert into public.business_settings (id) values (1);

alter table public.business_settings enable row level security;

-- Anyone can read them (terms show on the booking summary); only the owner edits.
create policy business_settings_read on public.business_settings for select to anon, authenticated
  using (true);
create policy business_settings_owner on public.business_settings for update to authenticated
  using (public.is_owner()) with check (public.is_owner());

grant select on public.business_settings to anon, authenticated;
grant update (business_name, owner_phone, owner_email, cancellation_terms, buffer_minutes, updated_at)
  on public.business_settings to authenticated;

-- Detailing address saved on the client's profile so it can be autofilled (US 1 / US 13)
alter table public.profiles add column if not exists address text;
grant update (address) on public.profiles to authenticated;

-- Everyone signed in can read work hours already; let visitors see them too (booking page).
create policy availability_public_read on public.availability_rules for select to anon
  using (true);
grant select on public.availability_rules to anon;

-- Replace the weekly hours in one step (all or nothing). Owner only.
-- p_hours: [{"weekday":1,"start_time":"08:00","end_time":"17:00"}, ...]
create function public.set_work_hours(p_hours jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_owner() then
    raise exception 'Only the owner can change work hours'; end if;
  delete from public.availability_rules where true;
  insert into public.availability_rules (weekday, start_time, end_time)
  select (h ->> 'weekday')::smallint, (h ->> 'start_time')::time, (h ->> 'end_time')::time
  from jsonb_array_elements(coalesce(p_hours, '[]'::jsonb)) as h;
end; $$;
revoke execute on function public.set_work_hours(jsonb) from public, anon;
grant execute on function public.set_work_hours(jsonb) to authenticated;

-- Backup log (US: backups). Written by the nightly GitHub Action, read by the owner.
create table public.backup_log (
  id         bigint generated always as identity primary key,
  ran_at     timestamptz not null default now(),
  status     text not null check (status in ('success', 'failed')),
  size_bytes bigint,
  details    text
);
alter table public.backup_log enable row level security;
create policy backup_log_owner_read on public.backup_log for select to authenticated
  using (public.is_owner());
grant select on public.backup_log to authenticated;
