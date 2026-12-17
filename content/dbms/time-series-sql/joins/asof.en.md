---
type: docs
title: '14.1.1 ASOF JOIN: The State Just Before an Event'
weight: 10
toc: true
aliases:
  - /dbms-9.0/time-series-sql/joins/asof/
---

{{< dbms_since "v9.0.0" >}}

This is the JOIN that answers questions like "what was the motor speed at the moment the alarm
sounded?".
Events and state are usually recorded at different times, so rows whose times match exactly are
rare.
ASOF JOIN finds the latest state that was in effect at the moment the event occurred. Within the
same key, it selects the single latest observation among the candidates whose right-hand time is at
or before the left-hand time. The same time is included.

`TOLERANCE 5s` allows only a difference of 5 seconds or less between the selected observation and
the event. Omitting it leaves the backward time difference unlimited. When there is no candidate,
or the tolerance is exceeded, the left-hand event is kept and the right-hand side is returned as
NULL.

With this chapter's exercise data, an event at 21 seconds selects the observation at 18 seconds.
The observation at 22 seconds is closer but lies in the event's future and is not a candidate.
The examples below vary the tolerance to confirm this behavior.

## Duplicates and Where Filters Go

When several candidates share the same key and time, the default `TIE ERROR` returns an error.
Specify a logical order with `TIE FIRST BY m.SEQ` or `TIE LAST BY m.SEQ`. If the ordering key is
NULL, or the tie persists to the end, nothing is selected and an error is returned. Do not depend
on physical storage order.

A WHERE in the right-hand input's subquery restricts the candidates up front. The final WHERE
filters results that have already been selected. Even when the final WHERE removes the selected
observation, the next candidate is not selected in its place. When chaining several time JOINs, the
reference time is the time of the original left-hand row.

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

`TOLERANCE 5s` allows only observations that precede the event and lie within 5 seconds.
The 21-second event picks the 18-second observation (324) and never looks at the 22-second one,
which is in the future.
The latest observation available to the 60-second event is the one at 50 seconds, 10 seconds away,
which exceeds the tolerance, so it is NULL.
Even with NULLs on the right, all 6 left-hand event rows remain.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/asof/01.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/asof/01.json)

```sql
SELECT e.ID AS EVENT_ID,CAST((TO_TIMESTAMP(e.TIME)-1798729200000000000)/1000000000 AS LONG) AS EVENT_S,
 m.ID AS MOTOR_ID,CAST((TO_TIMESTAMP(m.TIME)-1798729200000000000)/1000000000 AS LONG) AS MOTOR_S,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e ASOF JOIN TS13_MOTOR m ON e.NAME=m.NAME
TOLERANCE 5s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

The result is **6 rows**.

| EVENT_ID | EVENT_S | MOTOR_ID | MOTOR_S | MOTOR_VALUE |
| --- | --- | --- | --- | --- |
| 1 | 10 | 104 | 10 | 100 |
| 2 | 21 | 107 | 18 | 324 |
| 3 | 30 | 111 | 30 | 900 |
| 4 | 41 | 114 | 38 | 1444 |
| 5 | 46 | 116 | 44 | 1936 |
| 6 | 60 | NULL | NULL | NULL |


## 2. An Exact Time and a 0-Second Tolerance {#example-2}

`TOLERANCE 0s` allows only an observation at exactly the same time.
Only the 10- and 30-second events find an observation in the same second (104 and 111); the rest,
3 or 2 seconds away, are all NULL.
Setting the tolerance to 0 narrows ASOF effectively to a same-time lookup.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/asof/02.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/asof/02.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e ASOF JOIN TS13_MOTOR m ON e.NAME=m.NAME
TOLERANCE 0s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

The result is **6 rows**.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 104 | 100 |
| 2 | NULL | NULL |
| 3 | 111 | 900 |
| 4 | NULL | NULL |
| 5 | NULL | NULL |
| 6 | NULL | NULL |


## 3. The Inclusive Boundary of a 2-Second Tolerance {#example-3}

The tolerance boundary is **inclusive**. The 46-second event is exactly 2 seconds from the
44-second observation, satisfies `TOLERANCE 2s`, and selects 1936.
The 21- and 41-second events, 3 seconds away, are excluded and NULL.
Use this example as the reference when checking whether a boundary value is inclusive.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/asof/03.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/asof/03.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e ASOF JOIN TS13_MOTOR m ON e.NAME=m.NAME
TOLERANCE 2s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

The result is **6 rows**.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 104 | 100 |
| 2 | NULL | NULL |
| 3 | 111 | 900 |
| 4 | NULL | NULL |
| 5 | 116 | 1936 |
| 6 | NULL | NULL |


## 4. A Query with the Tolerance Omitted {#example-4}

Omitting TOLERANCE leaves the backward time difference unlimited.
The 60-second event, NULL in example 1, now selects the 50-second observation (2500) from 10
seconds earlier, so the NULL disappears.
Omit it only when a value must be filled no matter how old the state is.
Across a measurement outage a value from long ago can look like the current state.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/asof/04.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/asof/04.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e ASOF JOIN TS13_MOTOR m ON e.NAME=m.NAME

WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

The result is **6 rows**.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 104 | 100 |
| 2 | 107 | 324 |
| 3 | 111 | 900 |
| 4 | 114 | 1444 |
| 5 | 116 | 1936 |
| 6 | 118 | 2500 |


## 5. Restricting the Selected Result with the Final WHERE {#example-5}

The final WHERE is applied **after** the JOIN has finished selecting.
In example 4 events 1 and 2 picked 100 and 324, which `m.VALUE>500` filters out, leaving 4 rows.
An older observation satisfying the predicate is not sought in their place, so events 1 and 2 do not
remain as NULL — they drop out of the result entirely.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/asof/05.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/asof/05.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e ASOF JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE e.NAME='edu27_main' AND m.VALUE>500 ORDER BY e.ID;
```

The result is **4 rows**.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 3 | 111 | 900 |
| 4 | 114 | 1444 |
| 5 | 116 | 1936 |
| 6 | 118 | 2500 |


## 6. Filtering the Right-Hand Input First {#example-6}

Putting the same `VALUE>500` predicate in the right-hand subquery changes the candidate set
itself.
Observations above 500 start at 24 seconds, so the 10- and 21-second events have no candidate to
pick and become NULL.
The predicate is the same, yet example 5 gives 4 rows and this one gives 6 rows including NULLs.
Decide up front whether a predicate is for **restricting candidates** or for **filtering
results**.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/asof/06.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/asof/06.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e ASOF JOIN (
 SELECT NAME,TIME,ID,VALUE FROM TS13_MOTOR WHERE VALUE>500
) m TIMESTAMP(TIME) ON e.NAME=m.NAME
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

The result is **6 rows**.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | NULL | NULL |
| 2 | NULL | NULL |
| 3 | 111 | 900 |
| 4 | 114 | 1444 |
| 5 | 116 | 1936 |
| 6 | 118 | 2500 |


## 7. FIRST Selection by Logical Order at the Same Time {#example-7}

`TS13_TIES` holds both SEQ 1 (324) and SEQ 2 (325) at 18 seconds.
When the 21-second event picks that 18-second group there are two candidates, so an order must be
chosen.
`TIE FIRST BY r.SEQ` selects the smaller SEQ, 324.
The ordering key must be non-empty and unique within the group.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/asof/07.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/asof/07.json)

```sql
SELECT e.ID AS EVENT_ID,r.VALUE AS READING
FROM TS13_EVENT e ASOF JOIN (SELECT * FROM TS13_TIES WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME) ON e.NAME=r.NAME
TOLERANCE 5s TIE FIRST BY r.SEQ WHERE e.ID=2;
```

The result is **1 rows**.

| EVENT_ID | READING |
| --- | --- |
| 2 | 324 |


## 8. LAST Selection by Logical Order at the Same Time {#example-8}

Specifying `TIE LAST BY r.SEQ` on the same data selects the larger SEQ, 325.
The basis is the value of the designated ordering key, not the magnitude of VALUE or the INSERT
order.
Which one counts as "the later record" for the business has to be expressed in SEQ by whoever
inserts the data.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/asof/08.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/asof/08.json)

```sql
SELECT e.ID AS EVENT_ID,r.VALUE AS READING
FROM TS13_EVENT e ASOF JOIN (SELECT * FROM TS13_TIES WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME) ON e.NAME=r.NAME
TOLERANCE 5s TIE LAST BY r.SEQ WHERE e.ID=2;
```

The result is **1 rows**.

| EVENT_ID | READING |
| --- | --- |
| 2 | 325 |


## 9. The Default TIE ERROR Diagnoses a Duplicate {#example-9}

With no TIE specified the default is `TIE ERROR`.
There are two candidates at 18 seconds, so rather than quietly picking one it reports an error.
Resolve it by specifying FIRST or LAST with a unique ordering key, as in examples 7 and 8.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/asof/09.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/asof/09.json)

```sql
SELECT r.VALUE FROM TS13_EVENT e ASOF JOIN (SELECT * FROM TS13_TIES WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME) ON e.NAME=r.NAME WHERE e.ID=2;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

{{< dbms_version_status "changed" "v9.0.0" >}}

```text
[ERR-02391: E_TIE_CONFLICT: ASOF JOIN found multiple rows with the same key and timestamp. Specify TIE FIRST BY or TIE LAST BY with a unique ordering key.]
```

The selected time at or before the reference has multiple observations. `TIE FIRST BY r.SEQ` selects
the lowest sequence number. [Resolve ties](../../../troubleshooting/tie-conflict/#resolve)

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
A TAG table uses BASETIME as its time axis, whereas LOG and derived queries must declare which
column is the time axis explicitly with `TIMESTAMP(TIME)`. Declaring it as in example 7 makes it
run normally.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/asof/10.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/asof/10.json)

```sql
SELECT e.ID,r.VALUE FROM TS13_EVENT e ASOF JOIN TS13_TIES r ON e.NAME=r.NAME;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```
