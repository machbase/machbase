---
type: docs
title: '19.8 Resolve ties in time-series SQL'
weight: 180
toc: true
---

{{< dbms_since "v9.0.0" >}}

In Machbase 9.0 Standard Edition, `ERR-02391` means that an operation cannot choose one observation
for a key and timestamp or determine row order within a window. Check the operation name in the
message and supply a key that resolves the tie.

```text
[ERR-02391: E_TIE_CONFLICT: LATEST ON found multiple rows with the same key and timestamp. Specify TIE FIRST BY or TIE LAST BY with a unique ordering key.]
```

| Operation | Action |
|---|---|
| [LATEST ON](../../time-series-sql/latest/#example-9), [ASOF](../../time-series-sql/joins/asof/#example-9), [LT](../../time-series-sql/joins/lt/#example-9), [NEAREST](../../time-series-sql/joins/nearest/#example-9), [HORIZON](../../time-series-sql/joins/horizon/) | `TIE FIRST BY` / `TIE LAST BY` |
| [INTERPOLATE](../../time-series-sql/joins/interpolate/) | Check exact matches or each interpolation endpoint |
| [WINDOW JOIN](../../time-series-sql/joins/window/) | `INCLUDE PREVAILING TIE LAST BY r.SEQ` |
| [SPLICE](../../time-series-sql/joins/splice/#splice-tie) | `TIE LEFT FIRST BY l.ID` / `TIE RIGHT LAST BY r.ID` |
| [ROWS](../../time-series-sql/rows/#example-7) | Add a unique key to `ORDER BY` inside `OVER` |

[Download the tie examples](/assets/dbms-9.0/time-series-sql/tie-conflict/samples.zip) ·
[01-setup.sql](/assets/dbms-9.0/time-series-sql/tie-conflict/01-setup.sql) ·
[02-errors.sql](/assets/dbms-9.0/time-series-sql/tie-conflict/02-errors.sql) ·
[Expected results](/assets/dbms-9.0/time-series-sql/tie-conflict/expected.json)

## Reproduce a tie {#reproduce}

Use Standard Edition and a dedicated connection. Check that both table names are unused. Run one
statement at a time. The event occurs at second 21. Two observations occur at second 18 and one at
second 22.

Times in seconds are relative to `FROM_TIMESTAMP(1798729200000000000)`. The argument is in
nanoseconds since the epoch.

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

IDs 301 and 302 share the 18-second timestamp and have sequence numbers 1 and 2. Script 02
intentionally produces three errors.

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

Each of the next three statements returns ERR-02391. Continue on the same connection after each
error. LATEST and NEAREST restrict their input to times before second 20. INTERPOLATE encounters a
tie at the left endpoint, second 18. Omitting the policy is equivalent to `TIE ERROR`.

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

Use `TIE LAST BY` for the highest sequence number or `TIE FIRST BY` for the lowest. Replace LAST
with FIRST in these queries to compare the results.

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

Second 21 is three quarters of the way between the observations. With LAST the interpolated value is
`325 + (484 - 325) × 3/4 = 444.25`.

With FIRST, `324 + (484 - 324) × 3/4 = 444`.

## Troubleshooting {#tie-policies}

- **Duplicate ordering keys** — Add a secondary key such as `TIE LAST BY (r.SEQ, r.ID)` so the entire ordering tuple distinguishes every candidate at that time. A missing or NULL key can trigger the separate `E_TIE_ORDER_REQUIRED` error. Use non-NULL keys.
- **ASOF, LT, NEAREST and HORIZON** — Order the eligible rows at the selected timestamp.
- **INTERPOLATE JOIN** — If several observations match the reference time exactly, resolve the tie at that time. Otherwise, the two endpoints are checked independently. The `left endpoint` is at or before the reference time and the `right endpoint` is later. If `TIE LAST BY r.SEQ` still leaves ties, add a secondary key such as ID.
- **WINDOW JOIN** — `INCLUDE PREVAILING TIE LAST BY r.SEQ` selects a single observation from before the window. Rows tied within the window still contribute individually to the aggregate.
- **SPLICE JOIN** — Pairing rows at one timestamp or carrying forward a prior observation may require an order. Use `TIE LEFT FIRST BY l.ID` or `TIE RIGHT LAST BY r.ID` on the input named in the message. Specify both clauses if needed.
- **ROWS** — Add a unique key to `ORDER BY` inside `OVER`. An outer ORDER BY affects only output order. RANK, DENSE_RANK and RANGE allow peers.

## Running totals by row or by timestamp {#row-order}

With the sample data, `SUM(VALUE) OVER (PARTITION BY K ORDER BY TIME)` returns ERR-02391 because two
rows share second 18. The default cumulative frame requires a unique order. When you explicitly
specify `NULLS FIRST` or `NULLS LAST` and omit the frame, rows with equal ordering keys are grouped
together.

Use `ROWS` with a unique order to accumulate one row at a time. Use `RANGE` to give all rows at the
same timestamp the same total. For IDs 301, 302 and 303, the queries below return **324, 649, 1133**
and **649, 649, 1133**, respectively.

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
| Time joins, SPLICE, ROWS | ERR-02037 / 42804 · `Function [E_TIE_CONFLICT] argument data type does not match.` | ERR-02391 / 21000 |

With an updated SDK, branch on error number 2391. SQLSTATE 21000 also covers single-row subqueries
returning multiple rows. For older servers only, check for 2010 or 2037 together with
`E_TIE_CONFLICT` in the message. Actual syntax and type errors retain their codes.

Check diagnostics during both execution and fetching. A tie can surface at either stage.

Run `ALTER SESSION SET DETAILED_ERRORS = ON;` and retry the failing statement. The
`[MACHDIAG1 SQLSTATE=21000 ...]` header includes `POSITION` when the server can locate the
expression in the original SQL. Updated SDKs return the same SQLSTATE with details OFF. Read it
before the next request using SQLCLI `SQLGetDiagRec`, JDBC `getSQLState()`, Python `sqlstate` or
Embedded `MachErrorSQLState()`. Restore `ALTER SESSION SET DETAILED_ERRORS = OFF;` and drop the
example tables.

An index scan may defer an error on a prefetched row until that row is requested. If row one is
valid and row two has a tie, `LIMIT 1` can succeed on this path. Check for errors through the final
fetch to validate the full result.

[Error codes and SDK diagnostics](../../reference/error-codes/#tie-conflict)

[06-diagnostics.sql](/assets/dbms-9.0/time-series-sql/tie-conflict/06-diagnostics.sql) ·
[07-cleanup.sql](/assets/dbms-9.0/time-series-sql/tie-conflict/07-cleanup.sql)

Run `06-diagnostics.sql` one statement at a time in a dedicated session starting with details OFF.
Read diagnostics immediately after the error and restore OFF in that session. Finally, drop only the
two lab tables.

```sql
DROP TABLE T4724_TIES;
DROP TABLE T4724_EVENT;
```
