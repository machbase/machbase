---
type: dbms-v2
title: LT JOIN · Last reading strictly before an event
weight: 20
toc: true
original: /dbms/time-series-sql/joins/lt/
description: When looking up the state just before a settings change, exclude readings that may already reflect the change.
---

{{< dbms_since "v9.0.0" >}}

{{< v2-lab "join" "Match motor readings to events with LT" "lt" >}}

Select 10 seconds and switch between ASOF and LT. Including the exact time gives 100. Excluding it gives 64 from 8 seconds.

[ASOF JOIN](/dbms-v2/query/joins/asof/) accepts readings **at the event time**. LT accepts only readings **strictly before** it. The rest of the selection rules are similar.

This distinction matters when you need the value just before a change. Suppose equipment stops at 10 seconds and a sensor records the stopped state at that same instant. ASOF returns the stopped state. LT returns the reading from 8 seconds, before the stop. Choose according to whether a simultaneous reading represents the state **before** or **after** the change. Even within one second, the comparison uses the full timestamp, including fractional seconds.

On the exercise data, for the 10-second event ASOF selects the 100 at 10 seconds while LT selects the 64 at 8 seconds. The 30-second event likewise skips the 30-second observation and selects the 784 at 28 seconds.

For an alarm at 10 seconds with `TOLERANCE 2s`, LT searches **from 8 seconds inclusive to 10 seconds exclusive**. The lower boundary is within tolerance, and the upper boundary is the alarm itself. If no reading qualifies, the left row remains with NULL on the right. Duplicate timestamps and the distinction between input and output filters work as in [ASOF JOIN](/dbms-v2/query/joins/asof/).

The full definition of the writing order and argument restrictions is in [the full BNF of time-series JOIN, TIMESTAMP, and TIE](/dbms-v2/sql/syntax/time-series-join-syntax/).

Review the [shared setup and cleanup steps](/dbms-v2/query/#exercise-setup). Run `setup.sql` before trying the SQL below.

## Choose an example {#choose-an-example}

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [A 5-second tolerance on the common data](#example-1) | Success |
| 2 | [An exact time and a 0-second tolerance](#example-2) | Success |
| 3 | [The inclusive boundary of a 2-second tolerance](#example-3) | Success |
| 4 | [A query with the tolerance omitted](#example-4) | Success |
| 5 | [Restricting the selected result with the final WHERE](#example-5) | Success |
| 6 | [Filtering the right-hand input first](#example-6) | Success |
| 7 | [FIRST selection by logical order at the same time](#example-7) | Success |
| 8 | [LAST selection by logical order at the same time](#example-8) | Success |
| 9 | [The default TIE ERROR diagnoses a duplicate](#example-9) | Expected error |
| 10 | [A LOG input with no time axis is rejected](#example-10) | Expected error |

## 1. A 5-Second Tolerance on the Common Data {#example-1}

Compare this with [ASOF example 1](/dbms-v2/query/joins/asof/#example-1) under the same conditions. The 10-second event cannot use the 10-second observation and selects the 64 at 8 seconds, while the 30-second event selects the 784 at 28 seconds. The results for the 21-, 41-, and 46-second events, whose times do not coincide exactly, match ASOF. The 60-second event is 10 seconds from 50 seconds, exceeds the tolerance, and is NULL.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/lt/01.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/lt/01.json)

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

All six left-hand events remain. Every observation ID and value on the right is NULL. A reading strictly before an event cannot have a time difference of zero. To select simultaneous readings, use [ASOF with zero tolerance](/dbms-v2/query/joins/asof/#example-2).

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/lt/02.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/lt/02.json)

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

The tolerance boundary is inclusive. The 10-, 30-, and 46-second events each find an observation 2 seconds earlier, satisfy `TOLERANCE 2s`, and select 64, 784, and 1936. The 21- and 41-second events, whose nearest is 3 seconds earlier, are NULL.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/lt/03.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/lt/03.json)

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

Omitting `TOLERANCE` removes the limit on how far back LT can search. All six events here have earlier readings, so each gets a value. Even at 60 seconds LT selects 2500 from 50 seconds. The strict time condition still applies, so at 10 seconds LT selects 64 from 8 seconds.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/lt/04.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/lt/04.json)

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

The final WHERE is applied after selection finishes. In example 4 the 64 and 324 picked by events 1 and 2 are filtered out by `m.VALUE>500`, leaving 4 rows. An older observation satisfying the predicate is not sought in their place, so the two events do not become NULL — they disappear.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/lt/05.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/lt/05.json)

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

Putting the same predicate in the right-hand subquery narrows the candidate set itself. Observations above 500 start at 24 seconds, so the 10- and 21-second events have no candidate and are NULL. Example 5 gives 4 rows and this one gives 6 rows including NULLs. Use this form when you need "the preceding value that satisfies the predicate", and the form in example 5 when you want only "the cases where the preceding value satisfies the predicate".

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/lt/06.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/lt/06.json)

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

At 18 seconds `TS13_TIES` holds both SEQ 1 (324) and SEQ 2 (325). When the 21-second event picks that 18-second group there are two candidates, so an order must be chosen. `TIE FIRST BY r.SEQ` selects the smaller SEQ, 324.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/lt/07.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/lt/07.json)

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

`TIE LAST BY r.SEQ` selects the larger SEQ, 325, from the same 18-second group. The basis is the value of the designated ordering key, not the magnitude of VALUE or the INSERT order.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/lt/08.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/lt/08.json)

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

With no TIE specified the default is `TIE ERROR`. There are two candidates at 18 seconds, so rather than picking one arbitrarily it reports an error. Specify FIRST or LAST with a unique ordering key, as in examples 7 and 8.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/lt/09.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/lt/09.json)

```sql
SELECT r.VALUE FROM TS13_EVENT e LT JOIN (SELECT * FROM TS13_TIES WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME) ON e.NAME=r.NAME WHERE e.ID=2;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

{{< dbms_version_status "changed" "v9.0.0" >}}

```text
[ERR-02391: E_TIE_CONFLICT: LT JOIN found multiple rows with the same key and timestamp. Specify TIE FIRST BY or TIE LAST BY with a unique ordering key.]
```

There are multiple observations at the last time strictly before the reference. `TIE LAST BY r.SEQ` chooses the highest sequence number. [Resolve ties](/dbms-v2/troubleshooting/tie-conflict/#resolve)

<details>
<summary>Earlier diagnostic · ERR-02037 / SQLSTATE 42804</summary>

```text
Function [E_TIE_CONFLICT] argument data type does not match.
```

[Compatibility with earlier servers](/dbms-v2/troubleshooting/tie-conflict/#compatibility)

</details>

## 10. A LOG Input with No Time Axis Is Rejected {#example-10}

`TS13_TIES` is a LOG table and does have a column named TIME, but a name alone does not make a time axis. LOG and derived queries must declare which column is the time axis explicitly with `TIMESTAMP(TIME)`. Declaring it as in example 7 makes it run normally.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/lt/10.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/lt/10.json)

```sql
SELECT e.ID,r.VALUE FROM TS13_EVENT e LT JOIN TS13_TIES r ON e.NAME=r.NAME;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```
