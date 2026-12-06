-- The picture and the cover a student set on their profile (small JPEG data URLs, resized in the browser).
-- A missing row, or a null column, means the default: the Google photo (or initials) and the soft gradient cover.
create table "profile_look" (
  "userId" text primary key references "user"("id") on delete cascade,
  "avatar" text,
  "cover" text,
  "updatedAt" integer not null
);
