-- Finished essay gradings by a fingerprint of what was graded (prompt, target band, the essay's text with spacing
-- evened out, the chains and stance), so the same essay sent again gets the same review back without a new grading.
create table "review_cache" (
  "userId" text not null references "user"("id") on delete cascade,
  "hash" text not null,
  "review" text not null,
  "createdAt" integer not null,
  primary key ("userId", "hash")
);
