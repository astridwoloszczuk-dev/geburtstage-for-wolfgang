-- Run this in the Supabase SQL editor for the family-apps project
-- (mezayharkjyvnnhvdlww)

create table if not exists w_birthdays (
  id         serial primary key,
  name       text not null,
  birth_date text not null,   -- MM-DD format, e.g. "03-15"
  notes      text,
  created_by text,
  created_at timestamptz default now()
);

create table if not exists w_birthday_acks (
  birthday_id integer references w_birthdays(id) on delete cascade,
  ack_date    date not null,
  acked_by    text not null,
  primary key (birthday_id, ack_date, acked_by)
);

create table if not exists w_birthday_reminders (
  birthday_id integer references w_birthdays(id) on delete cascade,
  person_name text not null
);

-- Row-level security (allow full public access via anon key)
alter table w_birthdays         enable row level security;
alter table w_birthday_acks     enable row level security;
alter table w_birthday_reminders enable row level security;

create policy "Public access" on w_birthdays         for all using (true) with check (true);
create policy "Public access" on w_birthday_acks     for all using (true) with check (true);
create policy "Public access" on w_birthday_reminders for all using (true) with check (true);

-- After running this SQL:
-- Go to Supabase > Database > Replication and enable real-time for:
--   w_birthdays
--   w_birthday_acks
