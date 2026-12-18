# Machbase 9.0 Standard Edition · TAG INTERPOLATE JOIN

This exercise is independent of examples 1–8. Use a fresh practice database. Check these names first.

- `DOC_GAP_CLOCK`, `DOC_GAP_SENSOR`, `DOC_GAP_CASE`
- `DOC_GAP_NULL`, `DOC_GAP_POINT`, `DOC_GAP_HISTORY`

Rename any conflicting table throughout the scripts before starting. Run one statement at a time.
If CREATE fails, stop without running the cleanup script.

1. Run 01, then 02 through 07 in order, once each. Script 06 checks boundary values and removes
   its temporary LOG tables. Script 07 adds duplicate readings for C. To repeat, clean up with
   09 and start again at 01.
2. Run optional script 08 independently. Extract the ZIP to the empty directory
   `/srv/dfq/tag-interpolate` on the DB server or adjust the CSV path in 08. Verify the server's
   file access and the user's READ privilege. The script loads 20,000 rows, checks plans and
   values, and drops its own tables.
3. Script 09 removes the tables created by 01. If you stopped midway, check which objects you
   created before removing them.

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS --timezone +0900 -f 01-setup.sql
machsql -s 127.0.0.1 -P 5656 -u SYS --timezone +0900 -f 02-basic.sql
```

| Script | Expected values |
|---|---|
| 01-setup.sql | 2 reference times and 4 observations |
| 02-basic.sql | 2s → 12, 23. 1s → NULL, NULL |
| 03-explain.sql | PROBES=6, RHS_ROWS=4 with endpoint range access |
| 04-prefilter.sql | Wide bounds → 12, 23. Narrow bounds → NULL, NULL. Compare provenance in the last two queries. |
| 05-nearest.sql | NEAREST → 10, 20. INTERPOLATE → 12, 23 (2s), NULL, NULL (1s) |
| 06-boundaries.sql | Exact match → 10. Other cases → NULL |
| 07-tie.sql | FIRST → 12. LAST → 13 |
| 08-performance.sql | 20,000 rows. NEAREST → 9999. Both interpolation queries → 10000 |
| 09-cleanup.sql | Drop DOC_GAP_SENSOR and DOC_GAP_CLOCK |
