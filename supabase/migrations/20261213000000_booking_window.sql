-- Booking window: how far ahead clients can book, set by the owner.
--
-- The booking page reads business_settings.booking_window_days to decide how many
-- days the date picker shows. The trigger below checks it again in the database,
-- so a client can't get around it by calling book_appointment directly.
-- The owner and employees (and SQL run in the dashboard) are not limited.
--
-- Apply with: npx supabase@2.122.0 db push --linked

alter table public.business_settings
  add column if not exists booking_window_days integer not null default 60
  check (booking_window_days between 7 and 180);

grant update (booking_window_days) on public.business_settings to authenticated;

create or replace function public.check_booking_window() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_days integer;
begin
  -- Only client bookings: a signed-in user who is not staff
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  select booking_window_days into v_days from public.business_settings where id = 1;
  v_days := coalesce(v_days, 60);

  if new.starts_at > now() + make_interval(days => v_days) then
    raise exception 'Appointments can only be booked up to % days ahead', v_days;
  end if;
  return new;
end; $$;

drop trigger if exists appointments_booking_window on public.appointments;
create trigger appointments_booking_window
  before insert on public.appointments
  for each row execute function public.check_booking_window();
