# Machbase 9.0 Standard Edition · SELECT / OVER

Use a practice database without `DOC_LAG_SENSOR` or `DOC_MQTT`. Stop if CREATE fails.
Do not drop existing tables. Run one statement at a time and compare the results with `expected.json`.

- Run 01 for setup, then 02–07. Compare the direct calculation in 02 with the subquery in 07.
  On earlier servers, use 01 → 07 → 10.
- Run 08 independently. It creates and drops `DOC_MQTT`.
- The statements in 09 deliberately fail. Run each separately, inspect the diagnostic, and
  finish with 10 to drop the table from 01.
- Script 11 reads files without a table. On the DB server, extract the separate TEXT partition
  exercise ZIP into `/srv/dfq/text-partition`. Check file and directory READ access.

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -f 01-setup.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 02-delta.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 07-compatible.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 10-cleanup.sql
```
