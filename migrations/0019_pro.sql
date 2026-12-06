-- Pro, per account. until = null: no end (the free sample, until payments go live). source: 'sample' for now.
create table if not exists pro (
  userId text primary key references "user"(id) on delete cascade,
  since integer not null,
  until integer,
  source text not null
);
