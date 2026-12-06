-- The band a student is aiming for, asked once when they start (6–9). Every essay's comments are written toward it.
create table "goal" (
  "userId" text primary key references "user"("id") on delete cascade,
  "band" integer not null,
  "setAt" integer not null
);
