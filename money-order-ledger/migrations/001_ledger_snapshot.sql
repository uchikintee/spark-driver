create table ledger_snapshot (
  id integer primary key,
  payload text not null,
  constraint ledger_snapshot_one check (id = 1)
);
