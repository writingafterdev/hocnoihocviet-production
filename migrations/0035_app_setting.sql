-- Small switches the admin flips (for example whether a challenge is open). Only adds a table.
create table if not exists app_setting (
  key text primary key,
  value text not null
);
