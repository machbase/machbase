# Machbase 9.0 Standard Edition · ERR-02391 / SQLSTATE 21000

Use a dedicated connection and run one statement at a time. In your practice database, check that
`T4724_EVENT` and `T4724_TIES` are unused. If CREATE fails, stop. Never insert into or drop an existing table.

- Run 01 to create two tables, then 03–05 to compare the selected values and cumulative sums.
- The three SELECT statements in 02 deliberately fail. Inspect the diagnostic before each new request.
- Start optional exercise 06 in a dedicated session with DETAILED_ERRORS OFF. Check the diagnostic
  immediately after the failure, then run the final OFF statement on the same connection.
  POSITION is present only if a location is available.
- Script 07 drops both tables from 01. Compare each result with `expected.json`.

| SQL | FIRST | LAST |
|---|---:|---:|
| LATEST ON | 301 | 302 |
| NEAREST JOIN | 324 | 325 |
| INTERPOLATE JOIN | 444 | 444.25 |

| ID | ROWS | RANGE |
|---:|---:|---:|
| 301 | 324 | 649 |
| 302 | 649 | 649 |
| 303 | 1133 | 1133 |
