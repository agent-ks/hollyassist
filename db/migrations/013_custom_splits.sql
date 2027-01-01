-- Two custom ways to share an expense: by percentage, or by exact amounts.
alter table expenses drop constraint expenses_split_check;
alter table expenses add constraint expenses_split_check
  check (split in ('equal', 'person', 'kids', 'direct', 'percent', 'amount'));

-- In hundredths of a percent, so 33.33% is 3333. Only for a percentage split, which is worked out again when the total changes.
alter table expense_shares add column percent int check (percent between 1 and 10000);
