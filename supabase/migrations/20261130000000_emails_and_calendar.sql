-- #12 Email confirmations/reminders and #13 Google Calendar sync.
--
-- How it works:
--   1. Booking, changing or cancelling an appointment queues a job in notification_jobs
--      (triggers below). Reminder jobs are queued 24 hours before each appointment.
--   2. Every minute, pg_cron calls the process-jobs edge function (only if jobs are waiting).
--   3. process-jobs sends the email (Brevo) or updates Google Calendar, then reports back.
--      Failures retry after 1, 5, 15 and 60 minutes; after 5 tries the owner is emailed.
--   The appointment itself is always saved, whatever happens to the email or calendar.
--
-- Apply with: npx supabase@2.122.0 db push --linked
-- Then follow the setup guide to fill in private.app_config.

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

-- ---------------------------------------------------------------------------
-- Private settings (not reachable through the website's API)
-- ---------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.app_config (
  id            integer primary key default 1 check (id = 1),
  functions_url text,   -- https://<project-ref>.supabase.co/functions/v1
  cron_secret   text    -- must match the CRON_SECRET edge function secret
);
insert into private.app_config (id) values (1);

-- The owner's Google connection (one business calendar)
create table private.google_calendar (
  id            integer primary key default 1 check (id = 1),
  refresh_token text not null,
  account_email text,
  calendar_id   text not null default 'primary',
  connected_at  timestamptz not null default now()
);

-- One-time codes for the "Connect Google Calendar" round trip
create table private.oauth_states (
  state      text primary key,
  return_to  text not null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Appointment bookkeeping columns
-- ---------------------------------------------------------------------------
alter table public.appointments
  add column if not exists confirmation_sent_at timestamptz,
  add column if not exists reminder_sent_at     timestamptz,
  add column if not exists calendar_event_ids   jsonb not null default '{}'::jsonb,
  add column if not exists calendar_synced_at   timestamptz,
  add column if not exists calendar_sync_error  text;

-- ---------------------------------------------------------------------------
-- The job queue
-- ---------------------------------------------------------------------------
create table public.notification_jobs (
  id             bigint generated always as identity primary key,
  appointment_id uuid references public.appointments (id) on delete cascade,
  kind           text not null check (kind in ('confirmation', 'reminder', 'calendar_sync', 'owner_alert')),
  status         text not null default 'pending'
                 check (status in ('pending', 'processing', 'sent', 'failed', 'skipped')),
  attempts       integer not null default 0,
  run_after      timestamptz not null default now(),
  last_error     text,
  payload        jsonb,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- At most one waiting job of each kind per appointment (no duplicate emails or events)
create unique index notification_jobs_one_pending
  on public.notification_jobs (appointment_id, kind) where status = 'pending';
create index notification_jobs_due on public.notification_jobs (run_after) where status = 'pending';

alter table public.notification_jobs enable row level security;
create policy notification_jobs_owner_read on public.notification_jobs for select to authenticated
  using (public.is_owner());
grant select on public.notification_jobs to authenticated;

-- ---------------------------------------------------------------------------
-- Queue jobs when appointments change
-- ---------------------------------------------------------------------------
create function public.queue_appointment_jobs() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.notification_jobs (appointment_id, kind)
    values (new.id, 'confirmation'), (new.id, 'calendar_sync')
    on conflict (appointment_id, kind) where status = 'pending' do nothing;

  elsif (new.status, new.blocked_from, new.starts_at, new.ends_at, new.service_address,
         new.package_id, new.vehicle_id, new.client_notes)
        is distinct from
        (old.status, old.blocked_from, old.starts_at, old.ends_at, old.service_address,
         old.package_id, old.vehicle_id, old.client_notes) then
    -- Rescheduled, cancelled or edited: update (or remove) the calendar events
    insert into public.notification_jobs (appointment_id, kind)
    values (new.id, 'calendar_sync')
    on conflict (appointment_id, kind) where status = 'pending' do nothing;
  end if;
  return null;
end; $$;

create trigger appointments_queue_jobs
  after insert or update on public.appointments
  for each row execute function public.queue_appointment_jobs();

-- A rescheduled appointment gets a fresh reminder for its new date
create function public.reset_reminder_on_reschedule() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.starts_at is distinct from old.starts_at then
    new.reminder_sent_at := null;
  end if;
  return new;
end; $$;

create trigger appointments_reset_reminder
  before update on public.appointments
  for each row execute function public.reset_reminder_on_reschedule();

-- Queue a reminder 24 hours ahead (only for appointments booked more than a day out)
create function public.queue_due_reminders() returns integer
language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  insert into public.notification_jobs (appointment_id, kind)
  select a.id, 'reminder'
  from public.appointments a
  where a.status in ('pending', 'confirmed')
    and a.reminder_sent_at is null
    and a.starts_at > now()
    and a.starts_at <= now() + interval '24 hours'
    and a.created_at <= a.starts_at - interval '24 hours'
  on conflict (appointment_id, kind) where status = 'pending' do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end; $$;

-- ---------------------------------------------------------------------------
-- Everything the edge function needs about one appointment, as JSON
-- ---------------------------------------------------------------------------
create function public.appointment_details(p_appointment_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', a.id,
    'status', a.status,
    'blocked_from', a.blocked_from,
    'starts_at', a.starts_at,
    'ends_at', a.ends_at,
    'travel_minutes', a.travel_minutes,
    'service_address', a.service_address,
    'total_price_cents', a.total_price_cents,
    'client_notes', a.client_notes,
    'calendar_event_ids', a.calendar_event_ids,
    'client', jsonb_build_object(
      'full_name', p.full_name,
      'phone', p.phone,
      'email', coalesce(u.email, p.email)),
    'vehicle', jsonb_build_object(
      'make', v.make, 'model', v.model, 'year', v.year, 'color', v.color,
      'condition', v.condition, 'damage_notes', v.damage_notes, 'repainted', v.repainted),
    'package', pk.name,
    'add_ons', coalesce((
      select jsonb_agg(ad.name order by ad.name)
      from public.appointment_add_ons aa
      join public.add_ons ad on ad.id = aa.add_on_id
      where aa.appointment_id = a.id), '[]'::jsonb))
  from public.appointments a
  join public.profiles p on p.id = a.client_id
  left join auth.users u on u.id = a.client_id
  left join public.vehicles v on v.id = a.vehicle_id
  left join public.packages pk on pk.id = a.package_id
  where a.id = p_appointment_id;
$$;

-- ---------------------------------------------------------------------------
-- Called by the process-jobs edge function (service role only)
-- ---------------------------------------------------------------------------
create function public.claim_notification_jobs(p_limit integer default 20) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_jobs jsonb;
begin
  -- A run that crashed halfway: put its jobs back in the queue
  update public.notification_jobs set status = 'pending', updated_at = now()
  where status = 'processing' and updated_at < now() - interval '10 minutes';

  -- Reminders that no longer apply: cancelled, moved later, already sent, or in the past
  update public.notification_jobs j
  set status = 'skipped', updated_at = now(),
      last_error = 'Appointment cancelled, moved or already reminded'
  from public.appointments a
  where j.kind = 'reminder' and j.status = 'pending' and a.id = j.appointment_id
    and (a.status not in ('pending', 'confirmed') or a.reminder_sent_at is not null
         or a.starts_at <= now() or a.starts_at > now() + interval '25 hours');

  with picked as (
    select id from public.notification_jobs
    where status = 'pending' and run_after <= now()
    order by id
    limit p_limit
    for update skip locked
  ), claimed as (
    update public.notification_jobs j
    set status = 'processing', attempts = j.attempts + 1, updated_at = now()
    from picked where j.id = picked.id
    returning j.*
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', c.id, 'kind', c.kind, 'attempts', c.attempts, 'payload', c.payload,
           'appointment', case when c.appointment_id is null then null
                               else public.appointment_details(c.appointment_id) end)
           order by c.id), '[]'::jsonb)
  into v_jobs
  from claimed c;

  return jsonb_build_object(
    'jobs', v_jobs,
    'settings', (select to_jsonb(s) from public.business_settings s where s.id = 1),
    'calendar', (select jsonb_build_object('refresh_token', g.refresh_token, 'calendar_id', g.calendar_id)
                 from private.google_calendar g where g.id = 1));
end; $$;

-- p_ok + p_note  = done but nothing to send (marked skipped, e.g. calendar not connected)
-- p_ok, no note  = sent
-- not p_ok       = failed this time: retry later, or give up after 5 tries and alert the owner
create function public.finish_notification_job(
  p_job_id bigint, p_ok boolean, p_note text default null, p_calendar_event_ids jsonb default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  j public.notification_jobs%rowtype;
  v_delays integer[] := array[1, 5, 15, 60];  -- minutes before retry 1, 2, 3, 4
begin
  select * into j from public.notification_jobs where id = p_job_id for update;
  if not found then return; end if;

  if p_ok then
    update public.notification_jobs
    set status = case when p_note is null then 'sent' else 'skipped' end,
        last_error = p_note, updated_at = now()
    where id = p_job_id;

    if p_note is null and j.kind = 'confirmation' then
      update public.appointments set confirmation_sent_at = now() where id = j.appointment_id;
    elsif p_note is null and j.kind = 'reminder' then
      update public.appointments set reminder_sent_at = now() where id = j.appointment_id;
    elsif j.kind = 'calendar_sync' and p_calendar_event_ids is not null then
      update public.appointments
      set calendar_event_ids = p_calendar_event_ids, calendar_synced_at = now(), calendar_sync_error = null
      where id = j.appointment_id;
    end if;
    return;
  end if;

  if j.attempts >= 5 then
    update public.notification_jobs
    set status = 'failed', last_error = left(p_note, 1000), updated_at = now()
    where id = p_job_id;

    if j.kind = 'calendar_sync' then
      update public.appointments set calendar_sync_error = left(p_note, 1000) where id = j.appointment_id;
    end if;

    if j.kind <> 'owner_alert' then
      insert into public.notification_jobs (kind, payload)
      values ('owner_alert', jsonb_build_object(
        'failed_kind', j.kind,
        'appointment_id', j.appointment_id,
        'error', left(p_note, 1000)));
    end if;
  else
    update public.notification_jobs
    set status = 'pending', last_error = left(p_note, 1000), updated_at = now(),
        run_after = now() + make_interval(mins => v_delays[least(j.attempts, 4)])
    where id = p_job_id;
  end if;
end; $$;

-- ---------------------------------------------------------------------------
-- Google Calendar connection (owner)
-- ---------------------------------------------------------------------------

-- Step 1 (owner, from the dashboard through the google-oauth function): get a one-time code
create function public.create_calendar_connect_state(p_return_to text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_state text;
begin
  if not public.is_owner() then
    raise exception 'Only the owner can connect Google Calendar'; end if;
  if p_return_to !~ '^https?://' then
    raise exception 'Invalid return address'; end if;
  delete from private.oauth_states where created_at < now() - interval '15 minutes';
  v_state := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  insert into private.oauth_states (state, return_to) values (v_state, p_return_to);
  return v_state;
end; $$;

-- Step 2 (google-oauth function, service role): use up the code, get where to send the owner back
create function public.consume_calendar_connect_state(p_state text) returns text
language sql security definer set search_path = '' as $$
  delete from private.oauth_states
  where state = p_state and created_at > now() - interval '15 minutes'
  returning return_to;
$$;

-- Step 3 (google-oauth function, service role): save the connection and sync upcoming appointments
create function public.save_google_calendar(p_refresh_token text, p_account_email text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.google_calendar (id, refresh_token, account_email, connected_at)
  values (1, p_refresh_token, p_account_email, now())
  on conflict (id) do update
    set refresh_token = coalesce(excluded.refresh_token, private.google_calendar.refresh_token),
        account_email = excluded.account_email,
        connected_at  = now();

  insert into public.notification_jobs (appointment_id, kind)
  select a.id, 'calendar_sync' from public.appointments a
  where a.status in ('pending', 'confirmed') and a.ends_at > now()
  on conflict (appointment_id, kind) where status = 'pending' do nothing;
end; $$;

create function public.calendar_status() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_owner() then raise exception 'Not authorized'; end if;
  return jsonb_build_object(
    'connected', exists (select 1 from private.google_calendar),
    'account_email', (select account_email from private.google_calendar where id = 1),
    'connected_at', (select connected_at from private.google_calendar where id = 1));
end; $$;

create function public.disconnect_google_calendar() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_owner() then raise exception 'Only the owner can disconnect Google Calendar'; end if;
  delete from private.google_calendar where id = 1;
end; $$;

-- ---------------------------------------------------------------------------
-- Who may call what
-- ---------------------------------------------------------------------------
revoke execute on function
  public.queue_due_reminders(), public.appointment_details(uuid),
  public.claim_notification_jobs(integer), public.finish_notification_job(bigint, boolean, text, jsonb),
  public.consume_calendar_connect_state(text), public.save_google_calendar(text, text),
  public.create_calendar_connect_state(text), public.calendar_status(), public.disconnect_google_calendar()
from public, anon, authenticated;

grant execute on function
  public.claim_notification_jobs(integer), public.finish_notification_job(bigint, boolean, text, jsonb),
  public.consume_calendar_connect_state(text), public.save_google_calendar(text, text)
to service_role;

grant execute on function
  public.create_calendar_connect_state(text), public.calendar_status(), public.disconnect_google_calendar()
to authenticated;

-- ---------------------------------------------------------------------------
-- Every minute: queue due reminders, then wake process-jobs if anything is waiting
-- ---------------------------------------------------------------------------
create function public.run_notification_jobs() returns void
language plpgsql security definer set search_path = '' as $$
declare cfg private.app_config%rowtype;
begin
  perform public.queue_due_reminders();

  select * into cfg from private.app_config where id = 1;
  if cfg.functions_url is null or cfg.cron_secret is null then
    return;  -- not set up yet (see the setup guide)
  end if;

  if exists (select 1 from public.notification_jobs where status = 'pending' and run_after <= now()) then
    perform net.http_post(
      url := cfg.functions_url || '/process-jobs',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', cfg.cron_secret),
      body := '{}'::jsonb,
      timeout_milliseconds := 30000);
  end if;
end; $$;
revoke execute on function public.run_notification_jobs() from public, anon, authenticated;

select cron.schedule('notification-jobs', '* * * * *', 'select public.run_notification_jobs()');
