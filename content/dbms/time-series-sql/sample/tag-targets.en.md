---
type: docs
title: '13.3.6 Querying a Tag Set at a Specific Time'
weight: 60
toc: true
aliases:
  - /dbms-8.9/time-series-sql/sample/tag-targets/
---

{{< dbms_since "v8.9.0" >}}

This is how to ask "what value did every machine have at a specific time".
It is the situation of deriving the values to show when a dashboard's time slider is placed at a
particular point.

The key is **putting the tag list on the left**.
Build the target tag set with `METADATA`, attach a target time to each tag, then use that list as
the left side of a time-series JOIN.
That way a tag with no observation at that time keeps its row and appears as NULL (example 3).
If only tags with observations came out, machines would appear to vanish from the screen, which is
why this structure matters.

Choose the JOIN according to what you want to show.

| Value you want | Use |
|---|---|
| The nearest among actually measured values | [NEAREST JOIN](../../joins/nearest/) with `TOLERANCE` |
| An estimate computed from the observations on either side | [INTERPOLATE JOIN](../../joins/interpolate/) with `COLUMNS` and `MAX GAP` |

You can apply the same target time to every tag, or build a different DATETIME per tag.

The target column of a derived input must be **declared explicitly** with
`TIMESTAMP(TARGET_TIME)` (example 7).
And that column must be a DATETIME rather than a string (example 8).
A string such as `'2027-01-01'` is parsed differently depending on the session settings, so build a
DATETIME with `FROM_TIMESTAMP` and expose that.

TS13_MOTOR in the examples below is observed at 2-second intervals, and the value is the square of
the seconds elapsed.
10 seconds = 100, 18 = 324, 22 = 484, 44 = 1936, 48 = 2304, and 50 = 2500.

The full definition of the writing order and argument restrictions is in
[the full BNF of SAMPLE, FILL, ALIGN, and EXPECT KEYS](../../../reference/sql/syntax/sample-fill-syntax/).

Check [the common setup and cleanup](../../#exercise-setup) first. The SQL below runs after setup.sql.

## Choosing an Example

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [The nearest observation at a tag set's reference time](#example-1) | Working |
| 2 | [Choosing the earlier observation at equal distance](#example-2) | Working |
| 3 | [Keeping the tag row when outside the tolerance](#example-3) | Working |
| 4 | [Allowing only the exact time](#example-4) | Working |
| 5 | [NULL when there is no exact time](#example-5) | Working |
| 6 | [Interpolating the source at a tag set's reference time](#example-6) | Working |
| 7 | [Not designating the DATETIME target column](#example-7) | Error check |
| 8 | [Using a string as the designated time axis is rejected](#example-8) | Error check |

## 1. The Nearest Observation at a Tag Set's Reference Time {#example-1}

It finds the real observation nearest to the target time of 21 seconds.
18 seconds in the past is 3 seconds away and 22 seconds in the future is 1 second away, so the 484
at 22 seconds is selected.
The tags were drawn from `METADATA` and placed on the left, so the result has as many rows as there
are tags.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/tag-targets/01.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/tag-targets/01.json)

```sql
SELECT t.NAME,t.TARGET_TIME,m.VALUE AS MOTOR_VALUE
FROM (
 SELECT NAME,FROM_TIMESTAMP(1798729221000000000) AS TARGET_TIME FROM TS13_MOTOR METADATA
 WHERE NAME='edu27_main'
) t TIMESTAMP(TARGET_TIME)
NEAREST JOIN TS13_MOTOR m ON t.NAME=m.NAME TOLERANCE 5s;
```

The result is **1 rows**.

| NAME | TARGET_TIME | MOTOR_VALUE |
| --- | --- | --- |
| edu27_main | 2027-01-01 00:00:21 | 484 |


## 2. Choosing the Earlier Observation at Equal Distance {#example-2}

From the target time of 46 seconds, 44 and 48 seconds are both 2 seconds away, an equal distance.
NEAREST chooses the earlier one on a tie, so the 1936 at 44 seconds comes out.
Do not guess which side wins at equal distance; rely on this rule.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/tag-targets/02.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/tag-targets/02.json)

```sql
SELECT t.NAME,t.TARGET_TIME,m.VALUE AS MOTOR_VALUE
FROM (
 SELECT NAME,FROM_TIMESTAMP(1798729246000000000) AS TARGET_TIME FROM TS13_MOTOR METADATA
 WHERE NAME='edu27_main'
) t TIMESTAMP(TARGET_TIME)
NEAREST JOIN TS13_MOTOR m ON t.NAME=m.NAME TOLERANCE 5s;
```

The result is **1 rows**.

| NAME | TARGET_TIME | MOTOR_VALUE |
| --- | --- | --- |
| edu27_main | 2027-01-01 00:00:46 | 1936 |


## 3. Keeping the Tag Row When outside the Tolerance {#example-3}

From the target time of 60 seconds the nearest observation is at 50 seconds, 10 seconds away,
which exceeds `TOLERANCE 5s`.
The value is NULL, but **the tag row does not disappear**.
The machine can stay on screen with only its value shown as "no data".
Widening the tolerance would make a value from 10 seconds ago look like the current one, so leaving
it NULL is often the safer choice.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/tag-targets/03.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/tag-targets/03.json)

```sql
SELECT t.NAME,t.TARGET_TIME,m.VALUE AS MOTOR_VALUE
FROM (
 SELECT NAME,FROM_TIMESTAMP(1798729260000000000) AS TARGET_TIME FROM TS13_MOTOR METADATA
 WHERE NAME='edu27_main'
) t TIMESTAMP(TARGET_TIME)
NEAREST JOIN TS13_MOTOR m ON t.NAME=m.NAME TOLERANCE 5s;
```

The result is **1 rows**.

| NAME | TARGET_TIME | MOTOR_VALUE |
| --- | --- | --- |
| edu27_main | 2027-01-01 00:01:00 | NULL |


## 4. Allowing Only the Exact Time {#example-4}

`TOLERANCE 0s` allows only an observation exactly at the target time.
There is a real observation at 10 seconds, so 100 comes out.
Use it when you must show only measurements with no estimates mixed in at all.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/tag-targets/04.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/tag-targets/04.json)

```sql
SELECT t.NAME,t.TARGET_TIME,m.VALUE AS MOTOR_VALUE
FROM (
 SELECT NAME,FROM_TIMESTAMP(1798729210000000000) AS TARGET_TIME FROM TS13_MOTOR METADATA
 WHERE NAME='edu27_main'
) t TIMESTAMP(TARGET_TIME)
NEAREST JOIN TS13_MOTOR m ON t.NAME=m.NAME TOLERANCE 0s;
```

The result is **1 rows**.

| NAME | TARGET_TIME | MOTOR_VALUE |
| --- | --- | --- |
| edu27_main | 2027-01-01 00:00:10 | 100 |


## 5. NULL When There Is No Exact Time {#example-5}

Querying 21 seconds with the same `TOLERANCE 0s` gives NULL, because there is no observation at
that time.
Example 1 returned 484 for the same 21 seconds. Only the tolerance differed.
Decide up front whether "measurements only" or "nearest value allowed" fits your work.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/tag-targets/05.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/tag-targets/05.json)

```sql
SELECT t.NAME,t.TARGET_TIME,m.VALUE AS MOTOR_VALUE
FROM (
 SELECT NAME,FROM_TIMESTAMP(1798729221000000000) AS TARGET_TIME FROM TS13_MOTOR METADATA
 WHERE NAME='edu27_main'
) t TIMESTAMP(TARGET_TIME)
NEAREST JOIN TS13_MOTOR m ON t.NAME=m.NAME TOLERANCE 0s;
```

The result is **1 rows**.

| NAME | TARGET_TIME | MOTOR_VALUE |
| --- | --- | --- |
| edu27_main | 2027-01-01 00:00:21 | NULL |


## 6. Interpolating the Source at a Tag Set's Reference Time {#example-6}

Querying the same 21 seconds with INTERPOLATE JOIN gives 444.
That is the value computed at the 21-second point on the line joining the 324 at 18 seconds and
the 484 at 22 seconds.
The difference is that the 484 in example 1 is a real observation while this 444 is a computed
value.

This interpolation joins **between source observations**.
It is a different operation from [LINEAR](../linear-gap/), which interpolates the averages of
SAMPLE buckets.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/tag-targets/06.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/tag-targets/06.json)

```sql
SELECT t.NAME,m.VALUE AS INTERPOLATED_VALUE
FROM (SELECT NAME,FROM_TIMESTAMP(1798729221000000000) AS TARGET_TIME FROM TS13_MOTOR METADATA
 WHERE NAME='edu27_main') t TIMESTAMP(TARGET_TIME)
INTERPOLATE JOIN TS13_MOTOR m ON t.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 4s;
```

The result is **1 rows**.

| NAME | INTERPOLATED_VALUE |
| --- | --- |
| edu27_main | 444 |


## 7. Not Designating the DATETIME Target Column {#example-7}

Even though the derived input has a DATETIME column named `TARGET_TIME`, it is rejected because
there is no `TIMESTAMP()` declaration.
That is because the time axis is never inferred from a column name alone.
State which column is the reference time explicitly, as in `t TIMESTAMP(TARGET_TIME)`.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/tag-targets/07.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/tag-targets/07.json)

```sql
SELECT t.NAME FROM (SELECT NAME,FROM_TIMESTAMP(1798729221000000000) AS TARGET_TIME FROM TS13_MOTOR METADATA) t NEAREST JOIN TS13_MOTOR m ON t.NAME=m.NAME;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```


## 8. Using a String as the Designated Time Axis Is Rejected {#example-8}

`'2027-01-01'` is a string and cannot be used as a time axis.
That is because a string can be parsed differently depending on the session's date format and time
zone settings.
Build a DATETIME with `FROM_TIMESTAMP` or `TO_DATE` and expose that.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/tag-targets/08.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/tag-targets/08.json)

```sql
SELECT t.NAME FROM (SELECT NAME,'2027-01-01' AS TARGET_TIME FROM TS13_MOTOR METADATA) t TIMESTAMP(TARGET_TIME) NEAREST JOIN TS13_MOTOR m ON t.NAME=m.NAME;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```
