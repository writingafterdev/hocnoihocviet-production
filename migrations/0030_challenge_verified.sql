-- Thử thách, checked on the server: the boxes the AI check passed ("passed", JSON ids), the paragraph text the AI reviewed, the Threads link in a
-- normalised form (one link, one account), and the device and connection a gift was opened from (one gift per device, a few per connection).
-- Adds columns and an index only; boxes finished before this are carried over from their attempts.
alter table "challenge_run" add column "passed" text not null default '[]';
alter table "challenge_run" add column "paraReviewed" text;
alter table "challenge_run" add column "threadsKey" text;
alter table "challenge_run" add column "giftDevice" text;
alter table "challenge_run" add column "giftIp" text;
create unique index "challenge_run_threadsKey" on "challenge_run" ("threadsKey") where "threadsKey" is not null;
update "challenge_run" set "passed" = coalesce((select json_group_array("statementId") from (select distinct a."statementId" from "drill_attempt" a
  where a."userId" = "challenge_run"."userId" and a."createdAt" >= "challenge_run"."startedAt" and a."statementId" in (select value from json_each("challenge_run"."deck")))), '[]');
