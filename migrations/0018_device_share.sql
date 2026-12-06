-- One browser = one share of the free daily allowance, however many accounts sign in on it.
-- `device` is a random id the browser keeps (cookie hnhv_dev, mirrored in localStorage); nothing else about the device.
create table "device_usage" (
  "device" text not null,
  "day" text not null,
  "kind" text not null,
  "count" integer not null default 0,
  primary key ("device", "day", "kind")
);
-- Which accounts used AI on which device, for the admin list of accounts that share one.
create table "device_seen" (
  "device" text not null,
  "userId" text not null references "user"("id") on delete cascade,
  "firstSeen" integer not null,
  "lastSeen" integer not null,
  primary key ("device", "userId")
);
create index "device_seen_user_idx" on "device_seen" ("userId");
