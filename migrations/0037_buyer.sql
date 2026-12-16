-- People who bought the macro document: the admin keeps the list (emails, lower case). A signed-in account whose email is here
-- gets the bigger AI pool (BUYER_POOL_LIMIT). Only adds a table.
create table if not exists buyer (
  email text primary key,
  addedAt integer not null
);
