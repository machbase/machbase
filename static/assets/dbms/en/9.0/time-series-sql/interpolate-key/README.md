# Machbase 9.0 Standard Edition · INTERPOLATE JOIN

This exercise runs independently of the shared time-series examples. In a fresh practice database,
check that `REQUESTS4720`, `OBSERVATIONS4720`, and `KEYS4720` are unused. Stop if CREATE fails.
Never drop an existing table.

## Match by plant and device

Run 01 → 02 → 04. Script 01 creates two input tables. Script 02 compares both the plant and
device IDs. Expect 20, 30, and NULL in ID order. Script 04 removes only the tables created by 01.

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -f 01-setup.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 02-mixed-key.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 04-cleanup.sql
```

## Calculate a key from the input

Run 03 separately. Extract the ZIP on the DB server into the empty directory
`/srv/dfq/interpolate-key` or update the CSV path in 03. Check that the server can read the CSV
and the database user has directory READ privileges. Script 03 creates `KEYS4720`, loads it from the
CSV, queries it, and drops it. SEQ increases by one per second. All 3,601 timestamps match exactly,
so V equals SEQ in every row. Compare with `expected.json`.
