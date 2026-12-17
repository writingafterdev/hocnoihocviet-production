-- Bank transfers SePay told us about that matched an order, one row per SePay transaction id (a webhook can arrive more than once). Only adds a table.
create table if not exists pay_tx (
  id integer primary key,
  orderCode integer not null,
  amount integer not null,
  at integer not null
);
