---
type: dbms-v2
title: ASOF JOIN · Most recent state
weight: 10
toc: true
original: /dbms/time-series-sql/joins/asof/
description: Find the latest reading for the same device at or before the alarm. Include exact matches and exclude readings older than the tolerance.
---

{{< dbms_since "v9.0.0" >}}

{{< v2-lab "join" "Match motor readings to events with ASOF" "asof" >}}

Select 10, 21, and 60 seconds in turn. With a tolerance of 5 seconds, the search covers **the 5 seconds leading up to the alarm**, including both endpoints.

| Alarm time | Search interval | Reading times in the interval | Starting point |
|---|---|---|---|
| 10 s | 5 through 10 s | 8 s, 10 s | 100 at 10 s |
| 21s | 16 through 21 s | 16 s, 18 s | 324 at 18 s |
| 60 s | 55 through 60 s | None | NULL in the right-hand columns only |

Alarms and motor readings can arrive at different intervals. ASOF selects **the last reading at or before the alarm** for the same device. An exact timestamp match qualifies. If you join on measurement time, an older reading that arrived late can qualify the next time you run the query.

`TOLERANCE 5s` allows only a difference of 5 seconds or less between the selected observation and the event. Omitting it leaves the backward time difference unlimited. When there is no candidate, or the tolerance is exceeded, the left-hand event is kept and the right-hand side is returned as NULL.

With this chapter's exercise data, an event at 21 seconds selects the observation at 18 seconds. The observation at 22 seconds is closer but lies in the event's future and is not a candidate. The examples below vary the tolerance to confirm this behavior.

## Duplicates and Where Filters Go {#duplicates-and-where-filters-go}

When several candidates share the same key and time, the default `TIE ERROR` returns an error. Specify a logical order with `TIE FIRST BY m.SEQ` or `TIE LAST BY m.SEQ`. If the ordering key is NULL, or the tie persists to the end, nothing is selected and an error is returned. Do not depend on physical storage order.

A WHERE in the right-hand input's subquery restricts the candidates up front. The final WHERE filters results that have already been selected. Even when the final WHERE removes the selected observation, the next candidate is not selected in its place. When chaining several time JOINs, the reference time is the time of the original left-hand row.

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

`TOLERANCE 5s` accepts readings at the event time or up to 5 seconds earlier. The event at 21 seconds selects 324 at 18 seconds. The reading at 22 seconds is in the future. For the event at 60 seconds the latest reading is at 50 seconds. The 10-second gap exceeds the tolerance, so the result is NULL. All six events on the left remain.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/asof/01.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/asof/01.json)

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

With `TOLERANCE 0s` only exact matches qualify. Only the events at 10 and 30 seconds find matching readings, with IDs 104 and 111. The other four rows have NULL in the right-hand columns. A zero tolerance limits ASOF to exact timestamps.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/asof/02.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/asof/02.json)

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

The boundary is **inclusive**. The event at 46 seconds is exactly 2 seconds after the reading at 44 seconds. It satisfies `TOLERANCE 2s` and selects 1936. At 21 and 41 seconds, the gap is 3 seconds. Both events remain with NULL in the right-hand columns. Use this example to check the boundary.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/asof/03.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/asof/03.json)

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

Without TOLERANCE there is no limit on how far back ASOF can look. At 60 seconds the NULL from example 1 becomes 2500, measured 10 seconds earlier at 50 seconds. The result is still NULL if there is no earlier or simultaneous reading for that key. After measurements stop, an old value can look like the current state.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/asof/04.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/asof/04.json)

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

The final WHERE applies **after the join has selected its matches**. In example 4, events 1 and 2 selected 100 and 324. The filter `m.VALUE>500` removes those events, leaving four rows. ASOF does not go back to look for older readings that pass the filter. Events 1 and 2 disappear entirely.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/asof/05.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/asof/05.json)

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

Putting the same `VALUE>500` predicate in the right-hand subquery changes the candidate set itself. Observations above 500 start at 24 seconds, so the 10- and 21-second events have no candidate to pick and become NULL. The predicate is the same, yet example 5 gives 4 rows and this one gives 6 rows including NULLs. Decide up front whether a predicate is for **restricting candidates** or for **filtering results**.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/asof/06.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/asof/06.json)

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

`TS13_TIES` holds both SEQ 1 (324) and SEQ 2 (325) at 18 seconds. When the 21-second event picks that 18-second group there are two candidates, so an order must be chosen. `TIE FIRST BY r.SEQ` selects the smaller SEQ, 324. The ordering key must be non-empty and unique within the group.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/asof/07.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/asof/07.json)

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

Specifying `TIE LAST BY r.SEQ` on the same data selects the larger SEQ, 325. The basis is the value of the designated ordering key, not the magnitude of VALUE or the INSERT order. Which one counts as "the later record" for the business has to be expressed in SEQ by whoever inserts the data.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/asof/08.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/asof/08.json)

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

With no TIE specified the default is `TIE ERROR`. There are two candidates at 18 seconds, so rather than quietly picking one it reports an error. Resolve it by specifying FIRST or LAST with a unique ordering key, as in examples 7 and 8.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/asof/09.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/asof/09.json)

```sql
SELECT r.VALUE FROM TS13_EVENT e ASOF JOIN (SELECT * FROM TS13_TIES WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME) ON e.NAME=r.NAME WHERE e.ID=2;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

{{< dbms_version_status "changed" "v9.0.0" >}}

```text
[ERR-02391: E_TIE_CONFLICT: ASOF JOIN found multiple rows with the same key and timestamp. Specify TIE FIRST BY or TIE LAST BY with a unique ordering key.]
```

The selected time at or before the reference has multiple observations. `TIE FIRST BY r.SEQ` selects the lowest sequence number. [Resolve ties](/dbms-v2/troubleshooting/tie-conflict/#resolve)

<details>
<summary>Earlier diagnostic · ERR-02037 / SQLSTATE 42804</summary>

```text
Function [E_TIE_CONFLICT] argument data type does not match.
```

[Compatibility with earlier servers](/dbms-v2/troubleshooting/tie-conflict/#compatibility)

</details>

## 10. A LOG Input with No Time Axis Is Rejected {#example-10}

`TS13_TIES` is a LOG table and does have a column named TIME, but a name alone does not make a time axis. A TAG table uses BASETIME as its time axis, whereas LOG and derived queries must declare which column is the time axis explicitly with `TIMESTAMP(TIME)`. Declaring it as in example 7 makes it run normally.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/asof/10.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/asof/10.json)

```sql
SELECT e.ID,r.VALUE FROM TS13_EVENT e ASOF JOIN TS13_TIES r ON e.NAME=r.NAME;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```
