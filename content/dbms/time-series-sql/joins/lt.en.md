---
type: docs
title: '14.1.2 LT JOIN: The Preceding State, Excluding the Same Time'
weight: 20
toc: true
aliases:
  - /dbms-9.0/time-series-sql/joins/lt/
---

{{< dbms_since "v9.0.0" >}}

It is almost the same as [ASOF JOIN](../asof/), with one difference.
ASOF accepts an observation at **the same time** as the event as a candidate, whereas LT looks only
at observations **strictly before** the event time.

That difference matters when you need "the value just before the change happened".
If a machine stopped at 10 seconds and the sensor recorded the stopped state at that same 10
seconds, ASOF brings back the stopped state while LT brings back the value at 8 seconds, just
before the stop.
When tracing a cause, LT is usually the right one.

On the exercise data, for the 10-second event ASOF selects the 100 at 10 seconds while LT selects
the 64 at 8 seconds.
The 30-second event likewise skips the 30-second observation and selects the 784 at 28 seconds.

The tolerance boundary is inclusive. When there is no candidate, or the time difference is
exceeded, the left-hand side is kept and the right-hand side is returned as NULL.
Handling duplicates at the same candidate time, and the difference between an input filter and an
output filter, work as they do for ASOF, so read the explanation in [ASOF JOIN](../asof/) as well.

The full definition of the writing order and argument restrictions is in
[the full BNF of time-series JOIN, TIMESTAMP, and TIE](../../../reference/sql/syntax/time-series-join-syntax/).

Check [the common setup and cleanup](../../#exercise-setup) first. The SQL below runs after setup.sql.

## Choosing an Example

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [A 5-second tolerance on the common data](#example-1) | Working |
| 2 | [An exact time and a 0-second tolerance](#example-2) | Working |
| 3 | [The inclusive boundary of a 2-second tolerance](#example-3) | Working |
| 4 | [A query with the tolerance omitted](#example-4) | Working |
| 5 | [Restricting the selected result with the final WHERE](#example-5) | Working |
| 6 | [Filtering the right-hand input first](#example-6) | Working |
| 7 | [FIRST selection by logical order at the same time](#example-7) | Working |
| 8 | [LAST selection by logical order at the same time](#example-8) | Working |
| 9 | [The default TIE ERROR diagnoses a duplicate](#example-9) | Error check |
| 10 | [A LOG input with no time axis is rejected](#example-10) | Error check |

## 1. A 5-Second Tolerance on the Common Data {#example-1}

Compare this with [ASOF example 1](../asof/#example-1) under the same conditions.
The 10-second event cannot use the 10-second observation and selects the 64 at 8 seconds, while the
30-second event selects the 784 at 28 seconds.
The results for the 21-, 41-, and 46-second events, whose times do not coincide exactly, match
ASOF.
The 60-second event is 10 seconds from 50 seconds, exceeds the tolerance, and is NULL.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/lt/01.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/lt/01.json)

```sql
SELECT e.ID AS EVENT_ID,CAST((TO_TIMESTAMP(e.TIME)-1798729200000000000)/1000000000 AS LONG) AS EVENT_S,
 m.ID AS MOTOR_ID,CAST((TO_TIMESTAMP(m.TIME)-1798729200000000000)/1000000000 AS LONG) AS MOTOR_S,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e LT JOIN TS13_MOTOR m ON e.NAME=m.NAME
TOLERANCE 5s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

The result is **6 rows**.

| EVENT_ID | EVENT_S | MOTOR_ID | MOTOR_S | MOTOR_VALUE |
| --- | --- | --- | --- | --- |
| 1 | 10 | 103 | 8 | 64 |
| 2 | 21 | 107 | 18 | 324 |
| 3 | 30 | 110 | 28 | 784 |
| 4 | 41 | 114 | 38 | 1444 |
| 5 | 46 | 116 | 44 | 1936 |
| 6 | 60 | NULL | NULL | NULL |


## 2. An Exact Time and a 0-Second Tolerance {#example-2}

All six rows are NULL, because LT and `TOLERANCE 0s` together are contradictory.
No observation can be strictly before the event and yet 0 seconds away from it.
To use an observation at the same time, use ASOF rather than LT.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/lt/02.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/lt/02.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e LT JOIN TS13_MOTOR m ON e.NAME=m.NAME
TOLERANCE 0s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

The result is **6 rows**.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | NULL | NULL |
| 2 | NULL | NULL |
| 3 | NULL | NULL |
| 4 | NULL | NULL |
| 5 | NULL | NULL |
| 6 | NULL | NULL |


## 3. The Inclusive Boundary of a 2-Second Tolerance {#example-3}

The tolerance boundary is inclusive. The 10-, 30-, and 46-second events each find an observation 2
seconds earlier, satisfy `TOLERANCE 2s`, and select 64, 784, and 1936.
The 21- and 41-second events, whose nearest is 3 seconds earlier, are NULL.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/lt/03.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/lt/03.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e LT JOIN TS13_MOTOR m ON e.NAME=m.NAME
TOLERANCE 2s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

The result is **6 rows**.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 103 | 64 |
| 2 | NULL | NULL |
| 3 | 110 | 784 |
| 4 | NULL | NULL |
| 5 | 116 | 1936 |
| 6 | NULL | NULL |


## 4. A Query with the Tolerance Omitted {#example-4}

Omitting TOLERANCE removes the backward limit, so every event receives a value.
The 60-second event selects the 2500 at 50 seconds too.
The "strictly before" condition still holds, however, so the 10-second event is still the 64 at 8
seconds.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/lt/04.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/lt/04.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e LT JOIN TS13_MOTOR m ON e.NAME=m.NAME

WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

The result is **6 rows**.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 103 | 64 |
| 2 | 107 | 324 |
| 3 | 110 | 784 |
| 4 | 114 | 1444 |
| 5 | 116 | 1936 |
| 6 | 118 | 2500 |


## 5. Restricting the Selected Result with the Final WHERE {#example-5}

The final WHERE is applied after selection finishes.
In example 4 the 64 and 324 picked by events 1 and 2 are filtered out by `m.VALUE>500`, leaving 4
rows.
An older observation satisfying the predicate is not sought in their place, so the two events do
not become NULL — they disappear.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/lt/05.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/lt/05.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e LT JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE e.NAME='edu27_main' AND m.VALUE>500 ORDER BY e.ID;
```

The result is **4 rows**.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 3 | 110 | 784 |
| 4 | 114 | 1444 |
| 5 | 116 | 1936 |
| 6 | 118 | 2500 |


## 6. Filtering the Right-Hand Input First {#example-6}

Putting the same predicate in the right-hand subquery narrows the candidate set itself.
Observations above 500 start at 24 seconds, so the 10- and 21-second events have no candidate and
are NULL.
Example 5 gives 4 rows and this one gives 6 rows including NULLs.
Use this form when you need "the preceding value that satisfies the predicate", and the form in
example 5 when you want only "the cases where the preceding value satisfies the predicate".

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/lt/06.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/lt/06.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e LT JOIN (
 SELECT NAME,TIME,ID,VALUE FROM TS13_MOTOR WHERE VALUE>500
) m TIMESTAMP(TIME) ON e.NAME=m.NAME
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

The result is **6 rows**.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | NULL | NULL |
| 2 | NULL | NULL |
| 3 | 110 | 784 |
| 4 | 114 | 1444 |
| 5 | 116 | 1936 |
| 6 | 118 | 2500 |


## 7. FIRST Selection by Logical Order at the Same Time {#example-7}

At 18 seconds `TS13_TIES` holds both SEQ 1 (324) and SEQ 2 (325).
When the 21-second event picks that 18-second group there are two candidates, so an order must be
chosen.
`TIE FIRST BY r.SEQ` selects the smaller SEQ, 324.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/lt/07.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/lt/07.json)

```sql
SELECT e.ID AS EVENT_ID,r.VALUE AS READING
FROM TS13_EVENT e LT JOIN (SELECT * FROM TS13_TIES WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME) ON e.NAME=r.NAME
TOLERANCE 5s TIE FIRST BY r.SEQ WHERE e.ID=2;
```

The result is **1 rows**.

| EVENT_ID | READING |
| --- | --- |
| 2 | 324 |


## 8. LAST Selection by Logical Order at the Same Time {#example-8}

`TIE LAST BY r.SEQ` selects the larger SEQ, 325, from the same 18-second group.
The basis is the value of the designated ordering key, not the magnitude of VALUE or the INSERT
order.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/lt/08.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/lt/08.json)

```sql
SELECT e.ID AS EVENT_ID,r.VALUE AS READING
FROM TS13_EVENT e LT JOIN (SELECT * FROM TS13_TIES WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME) ON e.NAME=r.NAME
TOLERANCE 5s TIE LAST BY r.SEQ WHERE e.ID=2;
```

The result is **1 rows**.

| EVENT_ID | READING |
| --- | --- |
| 2 | 325 |


## 9. The Default TIE ERROR Diagnoses a Duplicate {#example-9}

With no TIE specified the default is `TIE ERROR`.
There are two candidates at 18 seconds, so rather than picking one arbitrarily it reports an error.
Specify FIRST or LAST with a unique ordering key, as in examples 7 and 8.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/lt/09.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/lt/09.json)

```sql
SELECT r.VALUE FROM TS13_EVENT e LT JOIN (SELECT * FROM TS13_TIES WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME) ON e.NAME=r.NAME WHERE e.ID=2;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

{{< dbms_version_status "changed" "v9.0.0" >}}

```text
[ERR-02391: E_TIE_CONFLICT: LT JOIN found multiple rows with the same key and timestamp. Specify TIE FIRST BY or TIE LAST BY with a unique ordering key.]
```

There are multiple observations at the last time strictly before the reference. `TIE LAST BY r.SEQ`
chooses the highest sequence number. [Resolve ties](../../../troubleshooting/tie-conflict/#resolve)

<details>
<summary>Earlier diagnostic · ERR-02037 / SQLSTATE 42804</summary>

```text
Function [E_TIE_CONFLICT] argument data type does not match.
```

[Compatibility with earlier servers](../../../troubleshooting/tie-conflict/#compatibility)

</details>

## 10. A LOG Input with No Time Axis Is Rejected {#example-10}

`TS13_TIES` is a LOG table and does have a column named TIME, but a name alone does not make a
time axis.
LOG and derived queries must declare which column is the time axis explicitly with
`TIMESTAMP(TIME)`.
Declaring it as in example 7 makes it run normally.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/lt/10.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/lt/10.json)

```sql
SELECT e.ID,r.VALUE FROM TS13_EVENT e LT JOIN TS13_TIES r ON e.NAME=r.NAME;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```
