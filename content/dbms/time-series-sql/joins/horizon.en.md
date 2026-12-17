---
type: docs
title: '14.1.6 HORIZON JOIN: Querying Several Offset Times'
weight: 60
toc: true
aliases:
  - /dbms-9.0/time-series-sql/joins/horizon/
---

{{< dbms_since "v9.0.0" >}}

It handles the request "I want to see the state one minute before the alarm, at the alarm, and one
minute after, side by side" in a single query.
HORIZON JOIN adds several time offsets to each event to form query times and **performs an
[ASOF](../asof/) at each query time**.

`LIST(-1m, 0, 1m) AS h` creates three rows per event, so 6 events give 18 rows.
`h.offset` is an integer in nanoseconds and `h.timestamp` is the computed query time, while the
original event time is kept as it is.

A future offset is still an ASOF, so it brings back the state **before that query time**.
An offset of +1 minute does not fetch the value measured one minute later.
When there is no candidate at a query time, that offset's row does not disappear; only the
right-hand side becomes NULL.

There are two ways to write the offsets.

| Form | Description |
|---|---|
| `LIST(-1s, 0, 1s)` | Lists the offsets directly. They must ascend without duplicates (example 7). |
| `RANGE FROM -1s TO 4s STEP 2s` | Adds `STEP` from `FROM` up to the last offset that is **at most** `TO`. |

`RANGE` generates only up to the point that does not exceed `TO`. In the example above the offsets
are -1, 1, and 3 seconds; the next value, 5 seconds, exceeds the `TO` of 4 seconds and is excluded
(example 2).

The offset units are `ns`, `us`, `ms`, `s`, `m`, `h`, and `d`.
Months and years, whose lengths vary, as well as the week unit and compound offsets, cannot be used
(example 8).
Do not use it to change time zones.

The full definition of the writing order and argument restrictions is in
[the full BNF of time-series JOIN, TIMESTAMP, and TIE](../../../reference/sql/syntax/time-series-join-syntax/).

Check [the common setup and cleanup](../../#exercise-setup) first. The SQL below runs after setup.sql.

For `ERR-02391`, check the time selected for each offset. Use a unique `TIE FIRST BY` or
`TIE LAST BY` key to distinguish observations at that time.
[Resolve ties](../../../troubleshooting/tie-conflict/#tie-policies)

## Choosing an Example

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [Querying before, at, and after on the common data](#example-1) | Working |
| 2 | [RANGE's last offset at most TO](#example-2) | Working |
| 3 | [A single point at the current time](#example-3) | Working |
| 4 | [The state one second before and after](#example-4) | Working |
| 5 | [A single point where FROM equals TO](#example-5) | Working |
| 6 | [A regular step that includes both ends](#example-6) | Working |
| 7 | [A descending LIST is rejected](#example-7) | Error check |
| 8 | [A month unit is rejected in HORIZON](#example-8) | Error check |

## 1. Querying Before, At, and After on the Common Data {#example-1}

With offsets of -1 minute, 0, and +1 minute, each event gives 3 rows, 18 in all.
The query times of the 21-second event are -39, 21, and 81 seconds.
At -39 seconds there is no earlier observation and the result is NULL, at 21 seconds the 324 at 18
seconds is selected, and at 81 seconds the 2500 at 50 seconds, the last observation, is selected.
Reading QUERY_S and MOTOR_S side by side reveals the gap between the query time and the time of
the observation actually selected.
As the 81-second query fetching the 50-second value shows, a distant offset can bring back a value
from long before.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/horizon/01.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/horizon/01.json)

```sql
SELECT e.ID AS EVENT_ID,CAST((TO_TIMESTAMP(e.TIME)-1798729200000000000)/1000000000 AS LONG) AS EVENT_S,
 h.offset AS OFFSET_NS,CAST((TO_TIMESTAMP(h.timestamp)-1798729200000000000)/1000000000 AS LONG) AS QUERY_S,
 CAST((TO_TIMESTAMP(m.TIME)-1798729200000000000)/1000000000 AS LONG) AS MOTOR_S,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m ON e.NAME=m.NAME
LIST(-1m,0,1m) AS h WHERE e.NAME='edu27_main' ORDER BY e.ID,h.offset;
```

The first 8 of **18 rows**.

| EVENT_ID | EVENT_S | OFFSET_NS | QUERY_S | MOTOR_S | MOTOR_VALUE |
| --- | --- | --- | --- | --- | --- |
| 1 | 10 | -60000000000 | -50 | NULL | NULL |
| 1 | 10 | 0 | 10 | 10 | 100 |
| 1 | 10 | 60000000000 | 70 | 50 | 2500 |
| 2 | 21 | -60000000000 | -39 | NULL | NULL |
| 2 | 21 | 0 | 21 | 18 | 324 |
| 2 | 21 | 60000000000 | 81 | 50 | 2500 |
| 3 | 30 | -60000000000 | -30 | NULL | NULL |
| 3 | 30 | 0 | 30 | 30 | 900 |


## 2. RANGE's Last Offset at Most TO {#example-2}

`RANGE FROM -1s TO 4s STEP 2s` creates three offsets: -1, 1, and 3 seconds.
The next value, 5 seconds, exceeds the `TO` of 4 seconds and is excluded, so even though `TO` is 4
seconds there is no 4-second offset.
The 10-second event selects 8 seconds (64), 10 seconds (100), and 12 seconds (144) at 9, 11, and 13
seconds.
When you want an offset that includes `TO`, choose the values so that `STEP` lands on it exactly.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/horizon/02.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/horizon/02.json)

```sql
SELECT e.ID AS EVENT_ID,h.offset AS OFFSET_NS,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE FROM -1s TO 4s STEP 2s AS h WHERE e.NAME='edu27_main' ORDER BY e.ID,h.offset;
```

The first 8 of **18 rows**.

| EVENT_ID | OFFSET_NS | MOTOR_VALUE |
| --- | --- | --- |
| 1 | -1000000000 | 64 |
| 1 | 1000000000 | 100 |
| 1 | 3000000000 | 144 |
| 2 | -1000000000 | 324 |
| 2 | 1000000000 | 484 |
| 2 | 3000000000 | 576 |
| 3 | -1000000000 | 784 |
| 3 | 1000000000 | 900 |


## 3. A Single Point at the Current Time {#example-3}

`LIST(0)` has only one offset, so each event gives 1 row, 6 in all.
The result matches [ASOF example 4](../asof/#example-4).
HORIZON becomes the same as ASOF when the only offset is 0, which makes this form convenient to
query alongside as a comparison baseline.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/horizon/03.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/horizon/03.json)

```sql
SELECT e.ID AS EVENT_ID,h.offset AS OFFSET_NS,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m ON e.NAME=m.NAME
LIST(0) AS h WHERE e.NAME='edu27_main' ORDER BY e.ID,h.offset;
```

The result is **6 rows**.

| EVENT_ID | OFFSET_NS | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 0 | 100 |
| 2 | 0 | 324 |
| 3 | 0 | 900 |
| 4 | 0 | 1444 |
| 5 | 0 | 1936 |
| 6 | 0 | 2500 |


## 4. The State One Second Before and After {#example-4}

The offsets are narrowed to -1 second, 0, and +1 second.
Looking at the 10-second event: at 9 seconds the 64 from 8 seconds, at 10 seconds 100, and at 11
seconds **100** again.
That is because there is no new observation at 11 seconds and the next one is at 12 seconds.
Adding an offset does not change the value when no observation falls in between.
An offset meaningful for before-and-after comparison must be larger than the actual collection
period.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/horizon/04.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/horizon/04.json)

```sql
SELECT e.ID AS EVENT_ID,h.offset AS OFFSET_NS,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m ON e.NAME=m.NAME
LIST(-1s,0,1s) AS h WHERE e.NAME='edu27_main' ORDER BY e.ID,h.offset;
```

The first 8 of **18 rows**.

| EVENT_ID | OFFSET_NS | MOTOR_VALUE |
| --- | --- | --- |
| 1 | -1000000000 | 64 |
| 1 | 0 | 100 |
| 1 | 1000000000 | 100 |
| 2 | -1000000000 | 324 |
| 2 | 0 | 324 |
| 2 | 1000000000 | 484 |
| 3 | -1000000000 | 784 |
| 3 | 0 | 900 |


## 5. A Single Point Where FROM Equals TO {#example-5}

`RANGE FROM 1s TO 1s STEP 1s` creates only the single 1-second offset, giving 6 rows.
Setting `FROM` equal to `TO` gives the same result as `LIST(1s)`.
The 46-second event queries at 47 seconds and selects the 1936 at 44 seconds.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/horizon/05.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/horizon/05.json)

```sql
SELECT e.ID AS EVENT_ID,h.offset AS OFFSET_NS,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE FROM 1s TO 1s STEP 1s AS h WHERE e.NAME='edu27_main' ORDER BY e.ID,h.offset;
```

The result is **6 rows**.

| EVENT_ID | OFFSET_NS | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 1000000000 | 100 |
| 2 | 1000000000 | 484 |
| 3 | 1000000000 | 900 |
| 4 | 1000000000 | 1764 |
| 5 | 1000000000 | 1936 |
| 6 | 1000000000 | 2500 |


## 6. A Regular Step That Includes Both Ends {#example-6}

`RANGE FROM -2s TO 2s STEP 2s` gives -2, 0, and 2 seconds, including both ends.
Adding `STEP` from `FROM` lands exactly on `TO`, so unlike example 2 the upper bound is not
dropped.
The 10-second event selects 64, 100, and 144 at 8, 10, and 12 seconds.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/horizon/06.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/horizon/06.json)

```sql
SELECT e.ID AS EVENT_ID,h.offset AS OFFSET_NS,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE FROM -2s TO 2s STEP 2s AS h WHERE e.NAME='edu27_main' ORDER BY e.ID,h.offset;
```

The first 8 of **18 rows**.

| EVENT_ID | OFFSET_NS | MOTOR_VALUE |
| --- | --- | --- |
| 1 | -2000000000 | 64 |
| 1 | 0 | 100 |
| 1 | 2000000000 | 144 |
| 2 | -2000000000 | 324 |
| 2 | 0 | 324 |
| 2 | 2000000000 | 484 |
| 3 | -2000000000 | 784 |
| 3 | 0 | 900 |


## 7. A Descending LIST Is Rejected {#example-7}

`LIST(1s,0)` is rejected because its offsets descend.
A LIST must be written in ascending order without duplicates.
Write it from the smallest value, as in `LIST(0,1s)`.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/horizon/07.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/horizon/07.json)

```sql
SELECT e.ID FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m ON e.NAME=m.NAME LIST(1s,0) AS h;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_HORIZON_ORDER).
```


## 8. A Month Unit Is Rejected in HORIZON {#example-8}

`1mo` varies in length from month to month, cannot serve as a fixed offset, and is rejected.
An offset must be a single unit from `ns`, `us`, `ms`, `s`, `m`, `h`, and `d`.
Change it to a fixed duration such as `30d`.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/horizon/08.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/horizon/08.json)

```sql
SELECT e.ID FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m ON e.NAME=m.NAME LIST(1mo) AS h;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2382 - Invalid HORIZON offset. Use a signed literal with one unit (ns, us, ms, s, m, h, d), or 0 without a unit.
```
