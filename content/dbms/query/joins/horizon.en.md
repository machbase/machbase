---
type: dbms
title: HORIZON JOIN · Compare states at multiple times
weight: 60
toc: true
description: Compare states at equal intervals before and after an alarm. Look up the most recent available reading separately at each offset.
aliases:
  - /dbms/time-series-sql/joins/horizon/
  - /dbms-9.0/time-series-sql/joins/horizon/
---

{{< dbms_since "v9.0.0" >}}

{{< dbms-lab "join" "Match motor readings to events with HORIZON" "horizon" >}}

Select the alarm at **21 seconds** on the chart. Look up the last reading at each of three times, one minute before the alarm, at the alarm, and one minute later.

| Offset from alarm | Lookup time | Selected reading | Age of reading at lookup |
|---|---:|---|---|
| −1 min | −39s | None | Before the first reading |
| 0 | 21s | 324 at 18 s | 3 s |
| +1 min | 81s | 2500 at 50 s | 31 s |

A lookup at −39 seconds is 39 seconds before the reference time of the exercise. The `+1m` offset does not create a **new reading at 81 seconds**. The result alone cannot tell you whether the equipment actually stayed in that state after the last reading.

To compare the state one minute before an alarm, at the alarm, and one minute after it, use one HORIZON JOIN. It adds several offsets to each event timestamp and **runs [ASOF](/dbms/query/joins/asof/) at each resulting time**.

`LIST(-1m, 0, 1m) AS h` creates three rows per event, so 6 events give 18 rows. `h.offset` is an integer in nanoseconds and `h.timestamp` is the computed query time, while the original event time is kept as it is.

A positive offset also uses ASOF, so it selects a reading **at or before the lookup time**. To exclude stale readings, set a [tolerance](/dbms/sql/syntax/time-series-join-syntax/#horizon) for each HORIZON JOIN. The tolerance is relative to the time after adding the offset. A 5-second tolerance keeps the match at 21 seconds. At 81 seconds the reading is 31 seconds old, so the right-hand columns are NULL. Every offset keeps its row even when no reading qualifies.

There are two ways to write the offsets.

| Form | Explanation |
|---|---|
| `LIST(-1s, 0, 1s)` | Lists the offsets directly. They must ascend without duplicates (example 7). |
| `RANGE FROM -1s TO 4s STEP 2s` | Adds `STEP` from `FROM` up to the last offset that is **at most** `TO`. |

`RANGE` generates only up to the point that does not exceed `TO`. In the example above the offsets are -1, 1, and 3 seconds; the next value, 5 seconds, exceeds the `TO` of 4 seconds and is excluded (example 2).

The offset units are `ns`, `us`, `ms`, `s`, `m`, `h`, and `d`. Months and years, whose lengths vary, as well as the week unit and compound offsets, cannot be used (example 8). Do not use it to change time zones.

For the clause order and argument restrictions, see [the full BNF of time-series JOIN, TIMESTAMP, and TIE](/dbms/sql/syntax/time-series-join-syntax/).

Review the [shared setup and cleanup steps](/dbms/query/#exercise-setup). Run `setup.sql` before trying the SQL below.

For `ERR-02391`, check the time selected for each offset. Use a unique `TIE FIRST BY` or `TIE LAST BY` key to distinguish observations at that time. [Resolve ties](/dbms/troubleshooting/tie-conflict/#tie-policies)

## Choose an example {#choose-an-example}

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [Compare the state before, at, and after an event](#example-1) | Success |
| 2 | [Stop at the last RANGE step within TO](#example-2) | Success |
| 3 | [Look up only the event time](#example-3) | Success |
| 4 | [Compare one second before and after the event](#example-4) | Success |
| 5 | [Set FROM and TO to the same time](#example-5) | Success |
| 6 | [Include both endpoints with a regular step](#example-6) | Success |
| 7 | [Why a descending LIST fails](#example-7) | Expected error |
| 8 | [Why HORIZON excludes calendar months](#example-8) | Expected error |

## 1. Compare the state before, at, and after an event {#example-1}

With offsets of -1 minute, 0, and +1 minute, each event gives 3 rows, 18 in all. The query times of the 21-second event are -39, 21, and 81 seconds. At -39 seconds there is no earlier observation and the result is NULL, at 21 seconds the 324 at 18 seconds is selected, and at 81 seconds the 2500 at 50 seconds, the last observation, is selected. Reading QUERY_S and MOTOR_S side by side reveals the gap between the query time and the time of the observation actually selected. As the 81-second query fetching the 50-second value shows, a distant offset can bring back a value from long before.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/horizon/01.sql) · [Full result JSON](/assets/dbms/en/9.0/time-series-sql/joins/horizon/01.json)

```sql
SELECT e.ID AS EVENT_ID,CAST((TO_TIMESTAMP(e.TIME)-1798729200000000000)/1000000000 AS LONG) AS EVENT_S,
 h.offset AS OFFSET_NS,CAST((TO_TIMESTAMP(h.timestamp)-1798729200000000000)/1000000000 AS LONG) AS QUERY_S,
 CAST((TO_TIMESTAMP(m.TIME)-1798729200000000000)/1000000000 AS LONG) AS MOTOR_S,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m ON e.NAME=m.NAME
LIST(-1m,0,1m) AS h WHERE e.NAME='edu27_main' ORDER BY e.ID,h.offset;
```

The table shows the first 8 of **18 rows**.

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


## 2. Stop at the last RANGE step within TO {#example-2}

`RANGE FROM -1s TO 4s STEP 2s` creates three offsets: -1, 1, and 3 seconds. The next value, 5 seconds, exceeds the `TO` of 4 seconds and is excluded, so even though `TO` is 4 seconds there is no 4-second offset. The 10-second event selects 8 seconds (64), 10 seconds (100), and 12 seconds (144) at 9, 11, and 13 seconds. When you want an offset that includes `TO`, choose the values so that `STEP` lands on it exactly.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/horizon/02.sql) · [Full result JSON](/assets/dbms/en/9.0/time-series-sql/joins/horizon/02.json)

```sql
SELECT e.ID AS EVENT_ID,h.offset AS OFFSET_NS,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE FROM -1s TO 4s STEP 2s AS h WHERE e.NAME='edu27_main' ORDER BY e.ID,h.offset;
```

The table shows the first 8 of **18 rows**.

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


## 3. Look up only the event time {#example-3}

`LIST(0)` has only one offset, so each event gives 1 row, 6 in all. The result matches [ASOF example 4](/dbms/query/joins/asof/#example-4). HORIZON becomes the same as ASOF when the only offset is 0, which makes this form convenient to query alongside as a comparison baseline.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/horizon/03.sql) · [Full result JSON](/assets/dbms/en/9.0/time-series-sql/joins/horizon/03.json)

```sql
SELECT e.ID AS EVENT_ID,h.offset AS OFFSET_NS,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m ON e.NAME=m.NAME
LIST(0) AS h WHERE e.NAME='edu27_main' ORDER BY e.ID,h.offset;
```

The query returns **6 rows**.

| EVENT_ID | OFFSET_NS | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 0 | 100 |
| 2 | 0 | 324 |
| 3 | 0 | 900 |
| 4 | 0 | 1444 |
| 5 | 0 | 1936 |
| 6 | 0 | 2500 |


## 4. Compare one second before and after the event {#example-4}

With offsets of −1, 0, and +1 second around the 10-second event, the lookup at 9 seconds finds 64 from 8 seconds. The lookup at 10 seconds finds 100. At 11 seconds the result is **still 100** because the next reading arrives at 12 seconds. If the same value appears several times, check `MOTOR_S` to see whether there was a new reading. Widen the interval to match the sampling period if needed.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/horizon/04.sql) · [Full result JSON](/assets/dbms/en/9.0/time-series-sql/joins/horizon/04.json)

```sql
SELECT e.ID AS EVENT_ID,h.offset AS OFFSET_NS,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m ON e.NAME=m.NAME
LIST(-1s,0,1s) AS h WHERE e.NAME='edu27_main' ORDER BY e.ID,h.offset;
```

The table shows the first 8 of **18 rows**.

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


## 5. Set FROM and TO to the same time {#example-5}

`RANGE FROM 1s TO 1s STEP 1s` creates only the single 1-second offset, giving 6 rows. Setting `FROM` equal to `TO` gives the same result as `LIST(1s)`. The 46-second event queries at 47 seconds and selects the 1936 at 44 seconds.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/horizon/05.sql) · [Full result JSON](/assets/dbms/en/9.0/time-series-sql/joins/horizon/05.json)

```sql
SELECT e.ID AS EVENT_ID,h.offset AS OFFSET_NS,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE FROM 1s TO 1s STEP 1s AS h WHERE e.NAME='edu27_main' ORDER BY e.ID,h.offset;
```

The query returns **6 rows**.

| EVENT_ID | OFFSET_NS | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 1000000000 | 100 |
| 2 | 1000000000 | 484 |
| 3 | 1000000000 | 900 |
| 4 | 1000000000 | 1764 |
| 5 | 1000000000 | 1936 |
| 6 | 1000000000 | 2500 |


## 6. Include both endpoints with a regular step {#example-6}

`RANGE FROM -2s TO 2s STEP 2s` gives -2, 0, and 2 seconds, including both ends. Adding `STEP` from `FROM` lands exactly on `TO`, so unlike example 2 the upper bound is not dropped. The 10-second event selects 64, 100, and 144 at 8, 10, and 12 seconds.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/horizon/06.sql) · [Full result JSON](/assets/dbms/en/9.0/time-series-sql/joins/horizon/06.json)

```sql
SELECT e.ID AS EVENT_ID,h.offset AS OFFSET_NS,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE FROM -2s TO 2s STEP 2s AS h WHERE e.NAME='edu27_main' ORDER BY e.ID,h.offset;
```

The table shows the first 8 of **18 rows**.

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


## 7. Why a descending LIST fails {#example-7}

`LIST(1s,0)` is rejected because its offsets descend. A LIST must be written in ascending order without duplicates. Write it from the smallest value, as in `LIST(0,1s)`.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/horizon/07.sql) · [Full result JSON](/assets/dbms/en/9.0/time-series-sql/joins/horizon/07.json)

```sql
SELECT e.ID FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m ON e.NAME=m.NAME LIST(1s,0) AS h;
```

This statement deliberately triggers the following diagnostic.

```text
2010 - Syntax error: near token (E_HORIZON_ORDER).
```


## 8. Why HORIZON excludes calendar months {#example-8}

Months vary in length, so `1mo` is invalid as a fixed offset. Choose one unit from `ns`, `us`, `ms`, `s`, `m`, `h`, and `d`. To compare exactly 30 days later, use `30d`. This may land on a different calendar date from the same day next month.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/horizon/08.sql) · [Full result JSON](/assets/dbms/en/9.0/time-series-sql/joins/horizon/08.json)

```sql
SELECT e.ID FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m ON e.NAME=m.NAME LIST(1mo) AS h;
```

This statement deliberately triggers the following diagnostic.

```text
2382 - Invalid HORIZON offset. Use a signed literal with one unit (ns, us, ms, s, m, h, d), or 0 without a unit.
```
