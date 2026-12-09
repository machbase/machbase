---
type: docs
title: '13.1.8 SPLICE JOIN: The Change Points of Both Sides'
weight: 80
toc: true
aliases:
  - /dbms-8.9/time-series-sql/joins/splice/
---

{{< dbms_since "v8.9.0" >}}

The JOINs so far produced **one result per left-hand row**.
SPLICE JOIN does not anchor on one side; it builds **a time axis that merges the times of both
sides**.
One row appears at every moment either side gains a new observation, and the other side carries its
preceding state forward unchanged.

Use it when you want to place two signals on the same time axis and see, without gaps, "what state
each side was in at this moment". Events at the same time are merged into one row.

As a result **the same event can repeat across several rows**.
The 21-second event reappears each time motor changes at 22, 24, and 28 seconds (example 3).
That the left-hand row count and the result row count differ is the biggest departure from the
other JOINs.

In the exercise data motor has 18 observation times and event has 6.
Of those, 10 and 30 seconds exist on both sides and merge into one row each, so the merged time axis
comes to `18 + 4 = 22` rows (example 1).

motor is recorded from 0 seconds but the first event is at 10 seconds, so in the rows at 0, 4, and 8
seconds the event side is NULL (example 5).
Filtering out those 3 rows leaves 19 (example 2).
**The 19 rows are the result of applying a filter, not a fixed row count SPLICE always returns.**

The full definition of the writing order and argument restrictions is in
[the full BNF of time-series JOIN, TIMESTAMP, and TIE](../../../reference/sql/syntax/time-series-join-syntax/).

Check [the common setup and cleanup](../../#exercise-setup) first. The SQL below runs after setup.sql.

## Choosing an Example

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [The full event time axis, 22 rows](#example-1) | Working |
| 2 | [Requiring an event on the common data, 19 rows](#example-2) | Working |
| 3 | [The span over which the 21-second event is carried](#example-3) | Working |
| 4 | [Checking for events with no right-hand side](#example-4) | Working |
| 5 | [motor events before the first event](#example-5) | Working |
| 6 | [The last event and the preceding motor state](#example-6) | Working |
| 7 | [A non-equality ON key is rejected](#example-7) | Error check |
| 8 | [An input with no explicit time axis is rejected](#example-8) | Error check |

## 1. The Full Event Time Axis, 22 Rows {#example-1}

This is the full merge, queried without a filter.
The first 3 rows are motor observations before the first event (10 seconds), so their EVENT_ID is
NULL.
Event 1 (10 seconds) pairs with motor 104, 105, 106, and 107 and appears across 4 rows.
That is because after the event arrived at 10 seconds, motor changed three more times at 12, 16, and
18 seconds.

[Download SQL](/assets/dbms-8.9/time-series-sql/joins/splice/01.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/joins/splice/01.json)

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

Filtering the first 3 event-less rows with `e.ID IS NOT NULL` leaves 19 rows.
This is the form to use when you want only "the span after an event has occurred at least once".
Conversely, to see both sides, query without a filter as in example 1.

[Download SQL](/assets/dbms-8.9/time-series-sql/joins/splice/02.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/joins/splice/02.json)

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

Isolating event 2 (21 seconds) gives 4 rows.
At the 21-second event, motor's preceding state, the 324 at 18 seconds, is attached, and thereafter
**the same event 2 reappears** each time motor changes at 22, 24, and 28 seconds.
Counting event rows to derive the number of occurrences over-counts them through duplication, so
aggregate the source table directly when you need a count.

[Download SQL](/assets/dbms-8.9/time-series-sql/joins/splice/03.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/joins/splice/03.json)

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

There are 0 rows where `m.ID IS NULL`.
That is because motor is recorded from 0 seconds, so a preceding state already exists at every
event time.
Conversely, when one side starts recording late, NULLs appear in that span (example 5).

[Download SQL](/assets/dbms-8.9/time-series-sql/joins/splice/04.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/joins/splice/04.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE m.ID IS NULL ORDER BY CASE WHEN e.ID IS NULL THEN 0 ELSE e.ID END,m.ID;
```

The result is **0 rows**.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |


## 5. motor Events before the First Event {#example-5}

Querying `e.ID IS NULL` gives the 3 rows at 0, 4, and 8 seconds where only motor existed.
SPLICE merges both sides, so a span where only one side exists still appears in the result.
Those 3 rows show the fact that "no event had occurred yet".

[Download SQL](/assets/dbms-8.9/time-series-sql/joins/splice/05.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/joins/splice/05.json)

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

Event 6 (60 seconds) gives only 1 row, because there is no motor observation after 60 seconds.
The value carries the 2500 at 50 seconds, motor's last observation.
A value from 10 seconds earlier appears as the current state, so at the end of the time axis, query
motor's time alongside to see how old the state is.

[Download SQL](/assets/dbms-8.9/time-series-sql/joins/splice/06.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/joins/splice/06.json)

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

An inequality predicate such as `ON e.VALUE>m.VALUE` is rejected.
SPLICE has to decide "which series pair with which", so the ON must be an equality comparison.
To narrow the input with a value predicate, put it in the WHERE of the right-hand input subquery.

[Download SQL](/assets/dbms-8.9/time-series-sql/joins/splice/07.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/joins/splice/07.json)

```sql
SELECT e.ID FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.VALUE>m.VALUE;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_JOIN_ON_OP).
```


## 8. An Input with No Explicit Time Axis Is Rejected {#example-8}

`TS13_L` and `TS13_R` are LOG tables, so their time axes are not determined automatically.
Both sides must declare the time axis with `TIMESTAMP(TIME)`.
SPLICE merges the times of the two inputs, so declaring it on only one side is not enough.

[Download SQL](/assets/dbms-8.9/time-series-sql/joins/splice/08.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/joins/splice/08.json)

```sql
SELECT l.ID FROM TS13_L l SPLICE JOIN TS13_R r ON l.K=r.K;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```
