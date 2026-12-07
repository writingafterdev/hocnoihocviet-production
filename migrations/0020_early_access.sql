-- Emails let in before launch: their first Google sign-in may create an account while the countdown is on.
create table if not exists early_access (
  email text primary key,
  addedAt integer not null
);
