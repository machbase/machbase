# Machbase 9.0 Standard Edition · COUNT / SUM / OVER

Use an empty practice database separate from the shared ROWS exercises. Check that
`DOC_WIN4718`, `measurements`, and `WIN4718` are unused. If you find a conflict, rename the
practice table throughout the relevant scripts. Stop on CREATE errors and keep existing tables intact.

1. Run 01 once and compare 02–04. Finish with 07 to remove `DOC_WIN4718`.
2. Run 05 separately. It creates `measurements`, compares filter placement, and drops the table.
3. Optional script 06 reads a CSV file. On the DB server, extract the ZIP to an empty
   `/srv/dfq/window-aggregate` or update the path in 06. Check server file access and the user's
   READ privilege. The script loads 10,000 rows into `WIN4718`, runs three queries limited to
   5,011 rows, and drops the table. EXPLAIN FULL executes the query.

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -f 01-setup.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 02-count.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 03-running-sum.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 04-rows-range.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 07-cleanup.sql
```

| Script | Expected result in ID order |
|---|---|
| 02-count.sql | total_rows = 6, n_rows = 4/2, n_values = 3/1 (A/B), running_count = 1, 2, 3, 4, 1, 2 |
| 03-running-sum.sql | 5, 12, 15, 15, NULL, 9 |
| 04-rows-range.sql | by_row = 5, 12, 15, 15, NULL, 9. by_tick = 5, 15, 15, 15, NULL, 9 |
| 05-filter.sql | sample_id 100 → 5 when filtered first, 15 after aggregation |
| 06-explain.sql | Compare CURSOR_FETCH_WINDOW_SORT and ACCUM(ms) for LAG, SUM, and COUNT individually. |
