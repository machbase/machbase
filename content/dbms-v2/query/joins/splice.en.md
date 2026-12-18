---
type: dbms-v2
title: SPLICE JOIN · Changes in two signals
weight: 80
toc: true
original: /dbms/time-series-sql/joins/splice/
description: Show the latest state of both signals whenever an event or motor reading changes.
---

{{< dbms_since "v9.0.0" >}}

{{< v2-lab "join" "Match motor readings to events with SPLICE" "splice" >}}

Select 21 seconds on the chart. Alarm 2 appears in four rows. **Each new timestamp on either side** produces a row showing the latest state of both the alarm and the motor.

| Result time | New record at this time | Alarm ID | Motor reading time | Value |
|---:|---|---:|---:|---:|
| 21s | Alarm | 2 | 18s | 324 |
| 22s | Motor | 2 | 22s | 484 |
| 24s | Motor | 2 | 24s | 576 |
| 28s | Motor | 2 | 28s | 784 |

The value 324 shown at 21 seconds was measured at 18 seconds. At 30 seconds, alarm 3 and motor reading 111 arrive together, so the alarm ID changes. See [example 3](#example-3) for the source of these four rows.

In Machbase 9.0 Standard Edition, SPLICE JOIN merges observation times from both inputs for each key. When either side records a new observation, the result includes the latest value from the other side and its original observation time.

One observation on each side at the same time and key produces one row. For duplicates on either side, see [observations at the same time](#splice-tie).

For one row per alarm, use [ASOF JOIN](/dbms-v2/query/joins/asof/). Count alarms in the original alarm data. A SPLICE result can have several rows per alarm.

The sample data has 18 distinct motor timestamps and 6 alarm timestamps. The shared times, 10 and 30 seconds, each produce a single row. The combined timeline therefore has `18 + 4 = 22` rows (example 1).

The motor starts reporting at 0 seconds and the first alarm occurs at 10 seconds. At 0, 4, and 8 seconds the alarm side is NULL (example 5). Removing these three rows leaves 19 (example 2). **The filter determines the count of 19. The number of rows returned by SPLICE depends on the data.**

The full definition of the writing order and argument restrictions is in [the full BNF of time-series JOIN, TIMESTAMP, and TIE](/dbms-v2/sql/syntax/time-series-join-syntax/).

Check [the common setup and cleanup](/dbms-v2/query/#exercise-setup) first. Examples 1–8 use setup.sql.

[Join two sensors on the same device](#single-key) · [Many readings for a single key](#key-cost) · [Time range and preceding reading](#splice-range)

## Choose an example {#choose-an-example}

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [The full event time axis, 22 rows](#example-1) | Success |
| 2 | [Requiring an event on the common data, 19 rows](#example-2) | Success |
| 3 | [The span over which the 21-second event is carried](#example-3) | Success |
| 4 | [Checking for events with no right-hand side](#example-4) | Success |
| 5 | [motor events before the first event](#example-5) | Success |
| 6 | [The last event and the preceding motor state](#example-6) | Success |
| 7 | [A non-equality ON key is rejected](#example-7) | Expected error |
| 8 | [An input with no explicit time axis is rejected](#example-8) | Expected error |

## 1. The Full Event Time Axis, 22 Rows {#example-1}

This is the full merge, queried without a filter. The first 3 rows are motor observations before the first event (10 seconds), so their EVENT_ID is NULL. Event 1 (10 seconds) pairs with motor 104, 105, 106, and 107 and appears across 4 rows. That is because after the event arrived at 10 seconds, motor changed three more times at 12, 16, and 18 seconds.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/splice/01.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/splice/01.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.NAME=m.NAME
 ORDER BY CASE WHEN e.ID IS NULL THEN 0 ELSE e.ID END,m.ID;
```

The first 8 of **22 rows**.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| NULL | 101 | 0 |
| NULL | 102 | 16 |
| NULL | 103 | 64 |
| 1 | 104 | 100 |
| 1 | 105 | 144 |
| 1 | 106 | 256 |
| 1 | 107 | 324 |
| 2 | 107 | 324 |


## 2. Requiring an Event on the Common Data, 19 Rows {#example-2}

Filtering the first 3 event-less rows with `e.ID IS NOT NULL` leaves 19 rows. This is the form to use when you want only "the span after an event has occurred at least once". Conversely, to see both sides, query without a filter as in example 1.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/splice/02.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/splice/02.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE e.ID IS NOT NULL ORDER BY CASE WHEN e.ID IS NULL THEN 0 ELSE e.ID END,m.ID;
```

The first 8 of **19 rows**.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 104 | 100 |
| 1 | 105 | 144 |
| 1 | 106 | 256 |
| 1 | 107 | 324 |
| 2 | 107 | 324 |
| 2 | 108 | 484 |
| 2 | 109 | 576 |
| 2 | 110 | 784 |


## 3. The Span over Which the 21-Second Event Is Carried {#example-3}

Filtering to alarm 2 at 21 seconds produces four rows. The first row carries forward motor reading 107 from three seconds before the alarm. The new readings are 108, 109, and 110. The final `WHERE e.ID=2` filters the joined rows, keeping motor readings until the next alarm.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/splice/03.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/splice/03.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE e.ID=2 ORDER BY CASE WHEN e.ID IS NULL THEN 0 ELSE e.ID END,m.ID;
```

The result is **4 rows**.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 2 | 107 | 324 |
| 2 | 108 | 484 |
| 2 | 109 | 576 |
| 2 | 110 | 784 |


## 4. Checking for Events with No Right-Hand Side {#example-4}

There are 0 rows where `m.ID IS NULL`. That is because motor is recorded from 0 seconds, so a preceding state already exists at every event time. Conversely, when one side starts recording late, NULLs appear in that span (example 5).

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/splice/04.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/splice/04.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE m.ID IS NULL ORDER BY CASE WHEN e.ID IS NULL THEN 0 ELSE e.ID END,m.ID;
```

The result is **0 rows**.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |


## 5. motor Events before the First Event {#example-5}

Querying `e.ID IS NULL` gives the 3 rows at 0, 4, and 8 seconds where only motor existed. SPLICE merges both sides, so a span where only one side exists still appears in the result. Those 3 rows show the fact that "no event had occurred yet".

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/splice/05.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/splice/05.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE e.ID IS NULL ORDER BY CASE WHEN e.ID IS NULL THEN 0 ELSE e.ID END,m.ID;
```

The result is **3 rows**.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| NULL | 101 | 0 |
| NULL | 102 | 16 |
| NULL | 103 | 64 |


## 6. The Last Event and the Preceding motor State {#example-6}

Event 6 (60 seconds) gives only 1 row, because there is no motor observation after 60 seconds. The value carries the 2500 at 50 seconds, motor's last observation. A value from 10 seconds earlier appears as the current state, so at the end of the time axis, query motor's time alongside to see how old the state is.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/splice/06.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/splice/06.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE e.ID=6 ORDER BY CASE WHEN e.ID IS NULL THEN 0 ELSE e.ID END,m.ID;
```

The result is **1 rows**.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 6 | 118 | 2500 |


## 7. A Non-Equality ON Key Is Rejected {#example-7}

An inequality predicate such as `ON e.VALUE>m.VALUE` is rejected. SPLICE has to decide "which series pair with which", so the ON must be an equality comparison. To narrow the input with a value predicate, put it in the WHERE of the right-hand input subquery.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/splice/07.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/splice/07.json)

```sql
SELECT e.ID FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.VALUE>m.VALUE;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_JOIN_ON_OP).
```


## 8. An Input with No Explicit Time Axis Is Rejected {#example-8}

`TS13_L` and `TS13_R` are LOG tables, so their time axes are not determined automatically. Both sides must declare the time axis with `TIMESTAMP(TIME)`. SPLICE merges the times of the two inputs, so declaring it on only one side is not enough.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/splice/08.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/splice/08.json)

```sql
SELECT l.ID FROM TS13_L l SPLICE JOIN TS13_R r ON l.K=r.K;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```

## Join two sensors on the same device {#single-key}

[SPLICE lab](/assets/dbms-v2/en/9.0/time-series-sql/splice-key/samples.zip) · [01-setup.sql](/assets/dbms-9.0/time-series-sql/splice-key/01-setup.sql) · [02-single-key.sql](/assets/dbms-9.0/time-series-sql/splice-key/02-single-key.sql) · [05-cleanup.sql](/assets/dbms-9.0/time-series-sql/splice-key/05-cleanup.sql)

This lab is independent of examples 1–8. Use a fresh lab database with both table names available. Sensors A and B measure device 1 every 10 ms. B records each reading 3 ms after A.

The integer passed to `FROM_TIMESTAMP` is in nanoseconds. For example, 10 ms equals 10,000,000 ns.

```sql
CREATE LOG TABLE splice4719_a (k INTEGER, t DATETIME, v INTEGER);
CREATE LOG TABLE splice4719_b (k INTEGER, t DATETIME, v INTEGER);
INSERT INTO splice4719_a VALUES (1, FROM_TIMESTAMP(10000000), 10);
INSERT INTO splice4719_a VALUES (1, FROM_TIMESTAMP(20000000), 20);
INSERT INTO splice4719_b VALUES (1, FROM_TIMESTAMP(13000000), 30);
INSERT INTO splice4719_b VALUES (1, FROM_TIMESTAMP(23000000), 40);
```

A dot marks a new reading. Parentheses show the previous state. B has no reading yet at the first event.

```text
      10 ms       13 ms       20 ms       23 ms
A      ● 10 ───── (10) ──────  ● 20 ───── (20)
B      NULL        ● 30 ────── (30) ────── ● 40
```

`ON a.k = b.k` matches the device. `TIMESTAMP(t)` selects each input’s time axis. The query defines `event_ns` as an alias for the more recent observation time in nanoseconds.

```sql
SELECT CASE WHEN b.t IS NULL OR a.t >= b.t THEN TO_TIMESTAMP(a.t)
            ELSE TO_TIMESTAMP(b.t) END AS event_ns,
       TO_TIMESTAMP(a.t) AS a_ns, a.v AS a_val,
       TO_TIMESTAMP(b.t) AS b_ns, b.v AS b_val
FROM splice4719_a a TIMESTAMP(t)
SPLICE JOIN splice4719_b b TIMESTAMP(t) ON a.k = b.k
ORDER BY event_ns;
```

| EVENT_NS | A_NS | A_VAL | B_NS | B_VAL |
| ---: | ---: | ---: | ---: | ---: |
| 10000000 | 10000000 | 10 | NULL | NULL |
| 13000000 | 10000000 | 10 | 13000000 | 30 |
| 20000000 | 20000000 | 20 | 13000000 | 30 |
| 23000000 | 20000000 | 20 | 23000000 | 40 |

At 20 ms, A changes to 20. B still shows 30, measured at 13 ms. `B_NS` retains 13,000,000 so you can tell how old the reading is. [Check source IDs and times](/dbms-v2/query/provenance/#splice-sources)

After checking [the start time and the preceding reading](#splice-range) below, drop only the two tables you created for this example.

```sql
DROP TABLE splice4719_a;
DROP TABLE splice4719_b;
```

## When many observations share a key {#key-cost}

For many readings from one device, use the same device ID type in both tables and compare the columns directly with `ON a.k = b.k`. When eligible, Machbase 9.0 Standard Edition groups right-hand observations by key first to reduce repeated comparisons. No additional SQL option is required.

The following conditions describe the single-key optimization. See [SPLICE syntax](/dbms-v2/sql/syntax/time-series-join-syntax/#splice-key) for other join conditions.

- In the first join, compare one pair of same-type columns with `=`. Reversing the operands to `ON b.k = a.k` also works.
- Both sides use the default clock. `TIMESTAMP(t)` selects a time-axis column and can be used with the default clock.

| Key category | Eligible types |
|---|---|
| Signed integers | `SHORT`, `INTEGER`, `LONG` |
| Unsigned integers | `USHORT`, `UINTEGER`, `ULONG` |
| Text, time and address | `VARCHAR`, `DATETIME`, `IPV6` |

Composite predicates, computed keys, explicit SOURCE IDs or clock settings, and `WITH PROVENANCE` use the general comparison path. If device numbers repeat across factories, keep both conditions in `ON a.factory_id = b.factory_id AND a.device_id = b.device_id`. [Performance checks](/dbms-v2/operations/tuning/performance-query-tuning/#splice-cost)

Single-key optimization in SPLICE JOIN requires matching types. [Mixed integer keys in INTERPOLATE JOIN](/dbms-v2/query/joins/interpolate/#integer-keys) follow separate rules.

### Missing matches and NULLs {#missing-matches-and-nulls}

If one input is empty or has no matching key, each original row is retained with NULLs on the other side. Distinct keys remain separate even if their hashes match.

A row with a NULL key or time remains unpaired and supplies no state to later events. With a valid key and time, a NULL measurement is an observation and can become the latest state.

## Multiple observations at the same time {#splice-tie}

[04-tie.sql](/assets/dbms-9.0/time-series-sql/splice-key/04-tie.sql) · [Expected rows](/assets/dbms-9.0/time-series-sql/splice-key/expected.json)

The script creates and drops its own two tables. At 10 ns, the left IDs are 1 and 2 and the right IDs are 101, 102 and 103. At 20 ns, left ID 10 arrives.

| Representative | Left ID | Right ID |
|---|---|---|
| `FIRST` | `TIE LEFT FIRST BY L.ID` → 1 | `TIE RIGHT FIRST BY R.ID` → 101 |
| `LAST` | `TIE LEFT LAST BY L.ID` → 2 | `TIE RIGHT LAST BY R.ID` → 103 |

```sql
SELECT L.ID AS LI, R.ID AS RI
FROM T4373_SPP_L L TIMESTAMP(TM)
SPLICE JOIN T4373_SPP_R R TIMESTAMP(TM)
ON L.K=R.K
TIE LEFT FIRST BY L.ID
TIE RIGHT FIRST BY R.ID;
```

| LI | RI |
| ---: | ---: |
| 1 | 101 |
| 2 | 102 |
| 1 | 103 |
| 10 | 101 |

Rows are shown in pairing order for clarity. Specify a final `ORDER BY` if display order matters.

1. At 10 ns, pair (1, 101) and (2, 102) in ascending ID order on each side.
2. Right ID 103 remains. `TIE LEFT FIRST` supplies left ID 1 for it.
3. At 20 ns, the query carries forward right ID 101 selected by `TIE RIGHT FIRST`. With `TIE RIGHT LAST BY R.ID`, it carries forward ID 103.

`LAST` selects a representative and leaves the pairing order unchanged. The `BY` tuple must be non-NULL and unique in the time group where a representative is required. The default `ERROR` reports ambiguity when that choice is needed.

Check `left input` or `right input` in `ERR-02391`. Specify the affected side using `TIE LEFT FIRST BY L.ID` or `TIE RIGHT LAST BY R.ID`. Use both clauses if both sides need ordering. [Resolve ties](/dbms-v2/troubleshooting/tie-conflict/#tie-policies)

## Start time and prior observations {#splice-range}

Suppose you need events from 20 ms onward in the [two-sensor example](#single-key). Combining the full history and filtering by event time gives A = 20 and B = 30 at 20 ms. Removing earlier input rows drops B’s 13 ms observation, leaving B NULL at 20 ms.

The final `WHERE` applies to completed rows. Requiring `b.t` to be at least 20 ms also excludes the 20 ms event because its `b.t` is 13 ms. Adding `OR b.t IS NULL` still excludes a real time of 13 ms. [Check range access](/dbms-v2/operations/tuning/performance-query-tuning/#splice-plan)
