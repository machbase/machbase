---
type: dbms-v2
title: "ERR-02391 when choosing observations at the same time"
weight: 80
toc: true
description: "Decide which observation to keep when keys and timestamps match, and when to aggregate every observation instead."
original: /dbms/troubleshooting/tie-conflict/
---

{{< dbms_since "v9.0.0" >}}

In Machbase 9.0 Standard Edition, `ERR-02391` occurs when the server cannot choose an observation among rows with the same key and timestamp or determine row order within a window. First identify the operation in the message. To select the final correction for a tag at one measurement time, order by the recording sequence. If those sequence numbers also tie, add ID. If both readings should count, compare [running totals by row and by timestamp](#row-order) before choosing a policy that retains just one row.

{{< v2-lab "tie" "Choose between two values at the same time" >}}

```text
[ERR-02391: E_TIE_CONFLICT: LATEST ON found multiple rows with the same key and timestamp. Specify TIE FIRST BY or TIE LAST BY with a unique ordering key.]
```

| Operation | Action |
|---|---|
| [LATEST ON](/dbms-v2/query/latest/#example-9), [ASOF](/dbms-v2/query/joins/asof/#example-9), [LT](/dbms-v2/query/joins/lt/#example-9), [NEAREST](/dbms-v2/query/joins/nearest/#example-9), [HORIZON](/dbms-v2/query/joins/horizon/) | `TIE FIRST BY` / `TIE LAST BY` |
| [INTERPOLATE](/dbms-v2/query/joins/interpolate/) | Check exact matches or each interpolation endpoint |
| [WINDOW JOIN](/dbms-v2/query/joins/window/) | `INCLUDE PREVAILING TIE LAST BY r.SEQ` |
| [SPLICE](/dbms-v2/query/joins/splice/#splice-tie) | `TIE LEFT FIRST BY l.ID` / `TIE RIGHT LAST BY r.ID` |
| [ROWS](/dbms-v2/query/rows/#example-7) | Add a unique key to `ORDER BY` inside `OVER`. |

[Download the tie examples](/assets/dbms-v2/en/9.0/time-series-sql/tie-conflict/samples.zip) · [01-setup.sql](/assets/dbms-9.0/time-series-sql/tie-conflict/01-setup.sql) · [02-errors.sql](/assets/dbms-9.0/time-series-sql/tie-conflict/02-errors.sql) · [Expected results](/assets/dbms-9.0/time-series-sql/tie-conflict/expected.json)

## Reproduce a tie {#reproduce}

In Standard Edition, check that neither table name from the example is in use. Run one statement at a time on a dedicated connection. The event occurs at second 21. Two observations occur at second 18 and one at second 22.

The times are seconds relative to `FROM_TIMESTAMP(1798729200000000000)`. The argument to `FROM_TIMESTAMP` is in nanoseconds since the epoch.

| ID | Time (s) | VALUE | SEQ |
|---:|---:|---:|---:|
| 301 | 18 | 324 | 1 |
| 302 | 18 | 325 | 2 |
| 303 | 22 | 484 | 3 |

```text
 ID     18 s             21 s             22 s
301     324                │
302     325                │
303                        │              484
```

At second 18, ID 301 has `SEQ` equal to 1 and ID 302 has sequence number 2. Expect three errors in `02-errors.sql`. If your tool stops on errors, run the statements separately and then continue with the [examples that specify a tie-breaker](#resolve).

```sql
CREATE TAG TABLE T4724_EVENT(NAME VARCHAR(40) PRIMARY KEY,TIME DATETIME BASETIME,VALUE DOUBLE SUMMARIZED,ID INTEGER);
INSERT INTO T4724_EVENT VALUES('edu27_main',FROM_TIMESTAMP(1798729221000000000),2,2);
CREATE LOG TABLE T4724_TIES(ID INTEGER,K INTEGER,TIME DATETIME,VALUE DOUBLE,SEQ INTEGER,NAME VARCHAR(40));
INSERT INTO T4724_TIES VALUES(301,1,FROM_TIMESTAMP(1798729218000000000),324,1,'edu27_main');
INSERT INTO T4724_TIES VALUES(302,1,FROM_TIMESTAMP(1798729218000000000),325,2,'edu27_main');
INSERT INTO T4724_TIES VALUES(303,1,FROM_TIMESTAMP(1798729222000000000),484,3,'edu27_main');
EXEC TABLE_FLUSH(T4724_EVENT);
EXEC TABLE_FLUSH(T4724_TIES);
```

Each of the next three statements returns ERR-02391. Continue on the same connection after each error. LATEST and NEAREST restrict input to times before second 20. INTERPOLATE encounters the tie at its left endpoint, second 18. Omitting the policy is equivalent to `TIE ERROR`.

```sql
SELECT l.ID FROM T4724_TIES l TIMESTAMP(TIME)
WHERE l.TIME<FROM_TIMESTAMP(1798729220000000000)
LATEST ON TIME PARTITION BY K;

SELECT r.VALUE FROM T4724_EVENT e
NEAREST JOIN (SELECT * FROM T4724_TIES
WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME)
ON e.NAME=r.NAME
WHERE e.ID=2;

SELECT r.VALUE FROM T4724_EVENT e
INTERPOLATE JOIN T4724_TIES r TIMESTAMP(TIME)
ON e.NAME=r.NAME COLUMNS(r.VALUE) MAX GAP 10s
WHERE e.ID=2;
```

## Choose a unique ordering key {#resolve}

{{< v2-lab "tie" "Choose a representative observation at second 18" >}}

Check the error raised by `TIE ERROR`, then use the sequence number to pick the first and last records in turn. Compare both the ID and the measurement on the selected row in the SQL results.

Use `TIE LAST BY` for the highest sequence number or `TIE FIRST BY` for the lowest. Replace LAST with FIRST in these queries to compare the results.

[03-first.sql](/assets/dbms-9.0/time-series-sql/tie-conflict/03-first.sql) ·
[04-last.sql](/assets/dbms-9.0/time-series-sql/tie-conflict/04-last.sql)

```sql
SELECT l.ID FROM T4724_TIES l TIMESTAMP(TIME)
WHERE l.TIME<FROM_TIMESTAMP(1798729220000000000)
LATEST ON TIME PARTITION BY K TIE LAST BY l.SEQ;

SELECT r.VALUE FROM T4724_EVENT e
NEAREST JOIN (SELECT * FROM T4724_TIES
              WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME)
ON e.NAME=r.NAME TIE LAST BY r.SEQ
WHERE e.ID=2;

SELECT r.VALUE FROM T4724_EVENT e
INTERPOLATE JOIN T4724_TIES r TIMESTAMP(TIME)
ON e.NAME=r.NAME COLUMNS(r.VALUE) MAX GAP 10s TIE LAST BY (r.SEQ, r.ID)
WHERE e.ID=2;
```

| SQL | TIE FIRST | TIE LAST |
|---|---:|---:|
| LATEST ON · ID | 301 | 302 |
| NEAREST JOIN · VALUE | 324 | 325 |
| INTERPOLATE JOIN · VALUE | 444 | 444.25 |

With the same input, the `LATEST ON` example returns the row ID and the `NEAREST JOIN` example returns the chosen row’s value. Of the two measured interpolation endpoints, only the tied value at second 18 changes.

Second 21 is 3/4 of the way between the two observations. With LAST the interpolated value is `325 + (484 - 325) × 3/4 = 444.25`.

With FIRST, `324 + (484 - 324) × 3/4 = 444`.

## Troubleshooting {#tie-policies}

- **Duplicate ordering keys** — Add a secondary key such as `TIE LAST BY (r.SEQ, r.ID)` so the entire ordering tuple distinguishes every candidate at that time. A missing or NULL key can trigger the separate `E_TIE_ORDER_REQUIRED` error. Use non-NULL keys.
- **ASOF, LT, NEAREST and HORIZON** — Order the eligible rows at the selected timestamp.
- **INTERPOLATE JOIN** — If several observations match the reference time exactly, resolve the tie at that time. Otherwise, check both endpoints independently. The `left endpoint` is at or before the reference time and the `right endpoint` is later. If you have specified `TIE LAST BY r.SEQ` and SEQ still repeats, add a secondary key such as ID.
- **WINDOW JOIN** — `INCLUDE PREVAILING TIE LAST BY r.SEQ` selects one row from outside the window. Rows at the same timestamp inside the window contribute separately to the aggregate.
- **SPLICE JOIN** — Pairing rows at one timestamp or carrying forward a prior observation may require an order. Use `TIE LEFT FIRST BY l.ID` or `TIE RIGHT LAST BY r.ID` on the input named in the message. Specify both clauses if needed.
- **ROWS** — Add a unique key to `ORDER BY` inside `OVER`. An outer ORDER BY affects only the output order. RANK, DENSE_RANK and RANGE allow ties.

## Running totals by row or by timestamp {#row-order}

In the example, `SUM(VALUE) OVER (PARTITION BY K ORDER BY TIME)` returns ERR-02391 because it cannot order the two rows at second 18. The default running total with no explicit frame also requires a unique order. One exception is the default running total with explicit `NULLS FIRST` or `NULLS LAST`, which processes rows with the same sort key together.

Use `ROWS` with a unique order for a separate running total per row. Specify `RANGE` to give all rows at one time the same total. In ID order 301, 302, 303, the queries below return **324, 649, 1133** and **649, 649, 1133**, respectively.

```sql
SELECT ID, SUM(VALUE) OVER (
    PARTITION BY K ORDER BY TIME, SEQ
    ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
) AS S FROM T4724_TIES ORDER BY ID;

SELECT ID, SUM(VALUE) OVER (
    PARTITION BY K ORDER BY TIME
    RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
) AS S FROM T4724_TIES ORDER BY ID;
```

| ID | ROWS | RANGE |
|---:|---:|---:|
| 301 | 324 | 649 |
| 302 | 649 | 649 |
| 303 | 1133 | 1133 |

[05-rows-range.sql](/assets/dbms-9.0/time-series-sql/tie-conflict/05-rows-range.sql)

## Versions and application handling {#compatibility}

| Operation | Earlier code / SQLSTATE | New code / SQLSTATE |
|---|---|---|
| LATEST ON | ERR-02010 / 42601 · `Syntax error: near token (E_TIE_CONFLICT).` | ERR-02391 / 21000 |
| Time JOINs, SPLICE and ROWS | ERR-02037 / 42804 · `Function [E_TIE_CONFLICT] argument data type does not match.` | ERR-02391 / 21000 |

With an updated SDK, branch on error number 2391. SQLSTATE 21000 also covers single-row subqueries returning multiple rows. For older servers only, check for 2010 or 2037 together with `E_TIE_CONFLICT` in the message. Actual syntax and type errors retain their codes.

Check diagnostics during both execution and fetching. A tie can surface at either stage.

Run `ALTER SESSION SET DETAILED_ERRORS = ON;` and repeat the failing statement. `[MACHDIAG1 SQLSTATE=21000 ...]` includes `POSITION` only if the location in the original SQL is known. Updated SDKs return the same SQLSTATE even with detailed errors OFF. Before the next request, read the diagnostics with `SQLGetDiagRec` in SQLCLI, `getSQLState()` in JDBC, `sqlstate` in Python or `MachErrorSQLState()` in Embedded.

If an index read fetches a row in advance, the error may arrive only when the client requests that row. If the first row is valid and the second has a tie, `LIMIT 1` can succeed on this path. To validate the full result, read through the last row and check for errors.

[Error codes and SDK diagnostics](/dbms-v2/reference/error-codes/#tie-conflict)

[06-diagnostics.sql](/assets/dbms-9.0/time-series-sql/tie-conflict/06-diagnostics.sql) ·
[07-cleanup.sql](/assets/dbms-9.0/time-series-sql/tie-conflict/07-cleanup.sql)

Run `06-diagnostics.sql` one statement at a time on a dedicated connection that starts with detailed errors OFF. Read diagnostics immediately after each error, then restore the setting with the final OFF statement. Finally drop only the two tables you created in this exercise.

```sql
DROP TABLE T4724_TIES;
DROP TABLE T4724_EVENT;
```
