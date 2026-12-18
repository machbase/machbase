---
type: dbms-v2
title: WINDOW JOIN · Aggregate around an event
weight: 50
toc: true
original: /dbms/time-series-sql/joins/window/
description: Count and average the readings in a time interval when several measurements correspond to one event.
---

{{< dbms_since "v9.0.0" >}}

{{< v2-lab "join" "Match motor readings to events with WINDOW" "window" >}}

Even a fixed 60-second window can contain different numbers of readings depending on the alarm time. Select 21 and 60 seconds on the chart. For each alarm on the left, `WINDOW JOIN` defines a new time range on the right and **aggregates all observations in that range**.

| Alarm | 60-second window | Readings included | Interpretation |
|---|---|---|---|
| 21s | −39 through 21 s | 7 readings at 0, 4, 8, 10, 12, 16, and 18 s | Sum 904, average about 129.143 |
| 60 s | 0 through 60 s | All 18 readings from 0 to 50 s | The zero reading at 0 s counts too |

`RANGE BETWEEN 60s PRECEDING AND CURRENT ROW` **includes both endpoints**. Each row on the right counts even if several rows share a timestamp. Use aggregates such as `AVG(m.VALUE)` or `MAX(m.TIME)` for right-hand readings and times. Each alarm already defines its window, so the [first example](#example-1) needs no separate `GROUP BY`.

### No rows, a missing value, or a measured zero {#no-rows-a-missing-value-or-a-measured-zero}

| Input to the aggregate | COUNT(*) | COUNT(m.VALUE) | AVG(m.VALUE) |
|---|---:|---:|---:|
| Empty window | 0 | 0 | NULL |
| One reading with a NULL value | 1 | 0 | NULL |
| One reading with a measured value of 0 | 1 | 1 | 0 |

An empty window also makes `SUM` return NULL. Display both counts to distinguish an interruption in collection from a measured zero when the equipment stopped. Inspect a single alarm in [Average over the minute before an alarm](/dbms-v2/cookbook/window/).

## Window Boundaries and the Prevailing State {#window-boundaries-and-the-prevailing-state}

Use PRECEDING, CURRENT ROW, and FOLLOWING for the boundaries. WINDOW JOIN does not support UNBOUNDED. A NULL boundary yields an empty window, and a negative width is corrected to 0. A reversed range is an error.

The default, `EXCLUDE PREVAILING`, aggregates only rows inside the window. For a valid window, `INCLUDE PREVAILING` adds one preceding row for the same key **when no observation falls exactly at the start**. This also applies if there are other readings in the window.

| Window and observations | Extra row | Reason |
|---|---|---|
| Alarm at 21 s, window from 19 to 21 s | 18s | The window is empty and there is a reading just before 19 s |
| Alarm at 10 s, window from 8 to 10 s | None | A reading falls exactly at 8 s |
| Alarm at 10 s, window from 7 to 10 s | 4 s | Readings at 8 and 10 s, none at 7 s |

In the third case, adding the observation at 4 seconds gives three inputs at 4, 8, and 10 seconds. Including the preceding state changes what the average represents. `AVG` gives each row equal weight.

If several rows share the timestamp of the preceding state, select one with a unique sequence number on the right using, for example, `INCLUDE PREVAILING TIE LAST BY r.SEQ`. All rows inside the window still count. See [ERR-02391 and tie resolution](/dbms-v2/troubleshooting/tie-conflict/#tie-policies).

The window in this section is based on a **time range**. It is a different feature from [the ROWS window frame](/dbms-v2/query/rows/), which sets its range by row count.

The full definition of the writing order and argument restrictions is in [the full BNF of time-series JOIN, TIMESTAMP, and TIE](/dbms-v2/sql/syntax/time-series-join-syntax/).

Review the [shared setup and cleanup steps](/dbms-v2/query/#exercise-setup). Run `setup.sql` before trying the SQL below.

## Choose an example {#choose-an-example}

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [One-minute lookback on the shared data](#example-1) | Success |
| 2 | [An exact-time window whose ends coincide](#example-2) | Success |
| 3 | [The lower bound of a 3-second window is inclusive](#example-3) | Success |
| 4 | [A window with no observations](#example-4) | Success |
| 5 | [Adding the state before the lower bound](#example-5) | Success |
| 6 | [A 4-second window and COUNT(expr)](#example-6) | Success |
| 7 | [An UNBOUNDED boundary is rejected in WINDOW JOIN](#example-7) | Expected error |
| 8 | [An unaggregated right-hand raw value is rejected](#example-8) | Expected error |

## 1. One-minute lookback on the shared data {#example-1}

The window is a wide 60 seconds and takes in most of the observations. The window of the 21-second event holds 7 rows at 0, 4, 8, 10, 12, 16, and 18 seconds, and the average is `904 / 7 = 129.1428571`. As the events move later, the rows entering the window grow 4 → 7 → 11 → 14 → 16 → 18. When the window starts before the data does, only the observations that exist are aggregated, so check N alongside to see that averages in the early span rest on few samples.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/window/01.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/window/01.json)

```sql
SELECT e.ID AS EVENT_ID,COUNT(*) AS N,AVG(m.VALUE) AS MEAN
FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE BETWEEN 60s PRECEDING AND CURRENT ROW

WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

The result is **6 rows**.

| EVENT_ID | N | MEAN |
| --- | --- | --- |
| 1 | 4 | 45 |
| 2 | 7 | 129.1428571 |
| 3 | 11 | 331.6363636 |
| 4 | 14 | 529.4285714 |
| 5 | 16 | 694.5 |
| 6 | 18 | 884.2222222 |


## 2. An Exact-Time Window Whose Ends Coincide {#example-2}

`0s PRECEDING` defines a window that begins and ends at the event time. Only the events at 10 and 30 seconds have a reading at that exact instant and aggregate one row each. For every other event the window is empty, so `COUNT(*)` is 0 and AVG is NULL. Together these results tell you there was no measurement at that time.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/window/02.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/window/02.json)

```sql
SELECT e.ID AS EVENT_ID,COUNT(*) AS N,AVG(m.VALUE) AS MEAN
FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE BETWEEN 0s PRECEDING AND CURRENT ROW

WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

The result is **6 rows**.

| EVENT_ID | N | MEAN |
| --- | --- | --- |
| 1 | 1 | 100 |
| 2 | 0 | NULL |
| 3 | 1 | 900 |
| 4 | 0 | NULL |
| 5 | 0 | NULL |
| 6 | 0 | NULL |


## 3. The Lower Bound of a 3-Second Window Is Inclusive {#example-3}

The window of the 21-second event is `[18, 21]`, and since the lower bound is inclusive the 18-second observation enters as 1 row. The 10-second event gathers 2 rows at 8 and 10 seconds from `[7, 10]` for an average of 82, and the 30-second event gathers 2 rows at 28 and 30 seconds from `[27, 30]` for 842. Use the 21-second event as the reference when checking whether the lower bound is inclusive.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/window/03.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/window/03.json)

```sql
SELECT e.ID AS EVENT_ID,COUNT(*) AS N,AVG(m.VALUE) AS MEAN
FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE BETWEEN 3s PRECEDING AND CURRENT ROW

WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

The result is **6 rows**.

| EVENT_ID | N | MEAN |
| --- | --- | --- |
| 1 | 2 | 82 |
| 2 | 1 | 324 |
| 3 | 2 | 842 |
| 4 | 1 | 1444 |
| 5 | 1 | 1936 |
| 6 | 0 | NULL |


## 4. A Window with No Observations {#example-4}

Narrowing the window to 2 seconds makes the 21-second event's window `[19, 21]`, which drops the 18-second observation. The windows of the 21-, 41-, and 60-second events are empty, so `COUNT(*)` is 0 and the average is NULL. When the window is narrower than the collection period, empty windows like these appear often.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/window/04.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/window/04.json)

```sql
SELECT e.ID AS EVENT_ID,COUNT(*) AS N,AVG(m.VALUE) AS MEAN
FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE BETWEEN 2s PRECEDING AND CURRENT ROW

WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

The result is **6 rows**.

| EVENT_ID | N | MEAN |
| --- | --- | --- |
| 1 | 2 | 82 |
| 2 | 0 | NULL |
| 3 | 2 | 842 |
| 4 | 0 | NULL |
| 5 | 1 | 1936 |
| 6 | 0 | NULL |


## 5. Adding the State before the Lower Bound {#example-5}

This adds `INCLUDE PREVAILING` to the two-second window from example 4. The empty window at 21 seconds gains 324 from 18 seconds, just before its lower bound. The windows at 41 and 60 seconds gain 1444 from 38 seconds and 2500 from 50 seconds. No NULLs remain. The results at 10, 30, and 46 seconds stay the same because they have readings exactly at 8, 28, and 44 seconds, their lower bounds. The extra observations come from outside the window, changing the meaning of the average.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/window/05.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/window/05.json)

```sql
SELECT e.ID AS EVENT_ID,COUNT(*) AS N,AVG(m.VALUE) AS MEAN
FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE BETWEEN 2s PRECEDING AND CURRENT ROW
INCLUDE PREVAILING
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

The result is **6 rows**.

| EVENT_ID | N | MEAN |
| --- | --- | --- |
| 1 | 2 | 82 |
| 2 | 1 | 324 |
| 3 | 2 | 842 |
| 4 | 1 | 1444 |
| 5 | 1 | 1936 |
| 6 | 1 | 2500 |


## 6. A 4-Second Window and COUNT(expr) {#example-6}

With a 4-second window the 46-second event's window is `[42, 46]`, taking in 2 rows at 42 and 44 seconds for an average of `(1764 + 1936) / 2 = 1850`. In the 2-second window of example 4 there was only 1 row, giving 1936. Changing the window width changes both the sample count and the average, so check N alongside.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/window/06.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/window/06.json)

```sql
SELECT e.ID AS EVENT_ID,COUNT(*) AS N,AVG(m.VALUE) AS MEAN
FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE BETWEEN 4s PRECEDING AND CURRENT ROW

WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

The result is **6 rows**.

| EVENT_ID | N | MEAN |
| --- | --- | --- |
| 1 | 2 | 82 |
| 2 | 1 | 324 |
| 3 | 2 | 842 |
| 4 | 1 | 1444 |
| 5 | 2 | 1850 |
| 6 | 0 | NULL |


## 7. WINDOW JOIN rejects an UNBOUNDED boundary {#example-7}

WINDOW JOIN does not support an `UNBOUNDED` boundary. That is because a time window must be a finite range around the event time. Specify a concrete duration such as `60s PRECEDING`. When you need an aggregate that accumulates from the beginning, use [the ROWS window frame](/dbms-v2/query/rows/).

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/window/07.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/window/07.json)

```sql
SELECT COUNT(*) FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m ON e.NAME=m.NAME RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_WINDOW_UNBOUNDED).
```


## 8. An Unaggregated Right-Hand Raw Value Is Rejected {#example-8}

It is rejected because `m.VALUE` is queried without an aggregate. Several rows can enter the window, so there is no way to decide whose value to show. Aggregate it, as in `AVG(m.VALUE)` or `MAX(m.VALUE)`, or use [ASOF](/dbms-v2/query/joins/asof/) when you need just one row.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/window/08.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/window/08.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m ON e.NAME=m.NAME RANGE BETWEEN 1s PRECEDING AND CURRENT ROW;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_WINDOW_AGGREGATE).
```
