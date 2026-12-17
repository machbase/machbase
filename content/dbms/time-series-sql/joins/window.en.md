---
type: docs
title: '14.1.5 WINDOW JOIN: Aggregation over an Event''s Time Window'
weight: 50
toc: true
aliases:
  - /dbms-9.0/time-series-sql/joins/window/
---

{{< dbms_since "v9.0.0" >}}

The preceding JOINs return **a single row** of observation per event.
WINDOW JOIN **gathers and aggregates all** the observations within a time window around the event
time.
Use it when you want the character of a span rather than a single point, as in "the average speed
over the minute before the alarm".

`RANGE BETWEEN 60s PRECEDING AND CURRENT ROW` means `[event time − 60 seconds, event time]` and
**includes both ends**.

Several rows fall inside the window, so right-hand columns can be retrieved only through an
aggregate (example 8).
There is no notion of picking one representative row, so no TIE policy is used either.
When several rows share the same time, duplicates are not removed and each enters the aggregate.

When the window is empty, `COUNT(*)` and `COUNT(expr)` are 0, while AVG and SUM are NULL per each
function's empty-input rule.
A real row whose value is NULL counts in `COUNT(*)` but not in `COUNT(expr)`.
When you must distinguish "there was no observation" from "there was an observation whose value was
NULL", query both COUNTs together.

A raw column such as the right-hand time is also retrieved through an aggregate, as in
`MAX(m.TIME)`.

Rows inside the window are aggregated individually even at the same timestamp. If choosing the
preceding observation raises `ERR-02391`, specify an order such as
`INCLUDE PREVAILING TIE LAST BY r.SEQ`.
[Resolve ties](../../../troubleshooting/tie-conflict/#tie-policies)

## Window Boundaries and the Prevailing State

Use PRECEDING, CURRENT ROW, and FOLLOWING for the boundaries. WINDOW JOIN does not support
UNBOUNDED. A NULL boundary yields an empty window, and a negative width is corrected to 0. A
reversed range is an error.

The default is `EXCLUDE PREVAILING`.
`INCLUDE PREVAILING` pulls in one row for the state just before the lower bound and adds it when the
window is empty (example 5).
Use it on a signal that changes rarely, to express that "even with no record inside the window,
there was a state at that moment". The real rows inside the window are kept as they are, and if
several rows share the time being pulled in, a separate TIE policy is required.

The window in this section is based on a **time range**. It is a different feature from
[the ROWS window frame](../../rows/), which sets its range by row count.

The full definition of the writing order and argument restrictions is in
[the full BNF of time-series JOIN, TIMESTAMP, and TIE](../../../reference/sql/syntax/time-series-join-syntax/).

Check [the common setup and cleanup](../../#exercise-setup) first. The SQL below runs after setup.sql.

## Choosing an Example

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [A one-minute backward window on the common data](#example-1) | Working |
| 2 | [An exact-time window whose ends coincide](#example-2) | Working |
| 3 | [The lower bound of a 3-second window is inclusive](#example-3) | Working |
| 4 | [A window with no observations](#example-4) | Working |
| 5 | [Adding the state before the lower bound](#example-5) | Working |
| 6 | [A 4-second window and COUNT(expr)](#example-6) | Working |
| 7 | [An UNBOUNDED boundary is rejected in WINDOW JOIN](#example-7) | Error check |
| 8 | [An unaggregated right-hand raw value is rejected](#example-8) | Error check |

## 1. A One-Minute Backward Window on the Common Data {#example-1}

The window is a wide 60 seconds and takes in most of the observations.
The window of the 21-second event holds 7 rows at 0, 4, 8, 10, 12, 16, and 18 seconds, and the
average is `904 / 7 = 129.1428571`.
As the events move later, the rows entering the window grow 4 → 7 → 11 → 14 → 16 → 18.
When the window starts before the data does, only the observations that exist are aggregated, so
check N alongside to see that averages in the early span rest on few samples.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/window/01.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/window/01.json)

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

`0s PRECEDING` makes a single-point window whose lower and upper bounds are both the event time.
Only the 10- and 30-second events, which have an observation in the same second, aggregate 1 row;
for the rest the window is empty, `COUNT(*)` is 0, and AVG is NULL.
A row count of 0 together with a NULL average means "there was no measurement at that moment".

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/window/02.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/window/02.json)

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

The window of the 21-second event is `[18, 21]`, and since the lower bound is inclusive the
18-second observation enters as 1 row.
The 10-second event gathers 2 rows at 8 and 10 seconds from `[7, 10]` for an average of 82, and the
30-second event gathers 2 rows at 28 and 30 seconds from `[27, 30]` for 842.
Use the 21-second event as the reference when checking whether the lower bound is inclusive.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/window/03.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/window/03.json)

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

Narrowing the window to 2 seconds makes the 21-second event's window `[19, 21]`, which drops the
18-second observation.
The windows of the 21-, 41-, and 60-second events are empty, so `COUNT(*)` is 0 and the average is
NULL.
When the window is narrower than the collection period, empty windows like these appear often.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/window/04.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/window/04.json)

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

Only `INCLUDE PREVAILING` is added to the same 2-second window as example 4.
The empty window of the 21-second event gains the 324 at 18 seconds, the state just before the
lower bound; 41 seconds gains the 1444 at 38 seconds and 60 seconds the 2500 at 50 seconds, so no
NULLs remain.
The results of the 10-, 30-, and 46-second events, whose windows already held rows, do not change.
The added row is an observation from outside the window, so note that the meaning of the span
average changes.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/window/05.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/window/05.json)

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

With a 4-second window the 46-second event's window is `[42, 46]`, taking in 2 rows at 42 and 44
seconds for an average of `(1764 + 1936) / 2 = 1850`.
In the 2-second window of example 4 there was only 1 row, giving 1936.
Changing the window width changes both the sample count and the average, so check N alongside.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/window/06.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/window/06.json)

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


## 7. An UNBOUNDED Boundary Is Rejected in WINDOW JOIN {#example-7}

WINDOW JOIN does not support an `UNBOUNDED` boundary.
That is because a time window must be a finite range around the event time.
Specify a concrete duration such as `60s PRECEDING`.
When you need an aggregate that accumulates from the beginning, use
[the ROWS window frame](../../rows/).

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/window/07.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/window/07.json)

```sql
SELECT COUNT(*) FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m ON e.NAME=m.NAME RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_WINDOW_UNBOUNDED).
```


## 8. An Unaggregated Right-Hand Raw Value Is Rejected {#example-8}

It is rejected because `m.VALUE` is queried without an aggregate.
Several rows can enter the window, so there is no way to decide whose value to show.
Aggregate it, as in `AVG(m.VALUE)` or `MAX(m.VALUE)`, or use [ASOF](../asof/) when you need just
one row.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/window/08.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/window/08.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m ON e.NAME=m.NAME RANGE BETWEEN 1s PRECEDING AND CURRENT ROW;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_WINDOW_AGGREGATE).
```
