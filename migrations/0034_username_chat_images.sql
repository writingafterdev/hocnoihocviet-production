-- A username for everyone (like Instagram): the @name students tag each other with. Stored lowercase; one per account.
create table if not exists user_handle (
  userId text primary key references "user"(id) on delete cascade,
  username text not null,
  changedAt integer not null
);
create unique index if not exists user_handle_name on user_handle (username);
-- Pictures sent in Trò chiện: resized in the browser to a small JPEG, kept as base64 (like avatars). A message lists its picture ids in `images` (a JSON array).
create table if not exists chat_image (
  id text primary key,
  userId text not null references "user"(id) on delete cascade,
  mime text not null,
  data text not null,
  at integer not null
);
create index if not exists chat_image_user on chat_image (userId, at);
alter table chat_message add column images text;
