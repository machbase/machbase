---
type: dbms-v2
title: Dashboard for all devices at a given time
weight: 60
toc: true
original: /dbms/time-series-sql/sample/tag-targets/
description: Start with the list of devices to display so that even devices without a reading at the target time remain visible.
---

{{< v2-path "Device dashboard" "Registered tags" "Set the target time" "Time-series JOIN" "NULL for missing matches" >}}

{{< dbms_since "v9.0.0" >}}

To show all devices side by side when an alarm occurs, **query the registered tags first**. Starting from measurement history can omit devices with no readings at that time.

1. Select the tags to display from `METADATA`. Examples 1–6 use `WHERE NAME='edu27_main'` to focus on one device. To include every device, remove that name filter and check the resulting list.
2. Create a DATETIME target for each tag and declare it with `TIMESTAMP(TARGET_TIME)`.
3. Put this list on the left of the join. The name and target time remain even if the right side has no matching reading.
4. A final `WHERE` that requires a value on the right removes devices with no readings. Compare the number of tags on the left with the result row count first.

Choose the JOIN according to what you want to show.

| Value you want | Use |
|---|---|
| Last reading available by the target time | [ASOF JOIN](/dbms-v2/query/joins/asof/) with a tolerance |
| The nearest among actually measured values | [NEAREST JOIN](/dbms-v2/query/joins/nearest/) + `TOLERANCE` |
| An estimate computed from the observations on either side | [INTERPOLATE JOIN](/dbms-v2/query/joins/interpolate/) + `COLUMNS`, `MAX GAP` |

You can apply the same target time to every tag, or build a different DATETIME per tag.

The target column of a derived input must be **declared explicitly** with `TIMESTAMP(TARGET_TIME)` (example 7). And that column must be a DATETIME rather than a string (example 8). A string such as `'2027-01-01'` is parsed differently depending on the session settings, so build a DATETIME with `FROM_TIMESTAMP` and expose that.

The shared `TS13_MOTOR` table contains 18 observations spaced 2 or 4 seconds apart. Each value equals the elapsed seconds squared. Examples include 100 at 10 seconds, 324 at 18, 484 at 22, 1936 at 44, 2304 at 48, and 2500 at 50.

Use a [time-series JOIN](/dbms-v2/sql/syntax/time-series-join-syntax/) to retrieve an actual or interpolated value at a specific instant. To fill interval averages across a series of times, see [SAMPLE and EXPECT KEYS](/dbms-v2/sql/syntax/sample-fill-syntax/).

Review the [shared setup and cleanup steps](/dbms-v2/query/#exercise-setup). Run `setup.sql` before trying the SQL below.

## Choose an example {#choose-an-example}

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [The nearest observation at a tag set's reference time](#example-1) | Success |
| 2 | [Choosing the earlier observation at equal distance](#example-2) | Success |
| 3 | [Keeping the tag row when outside the tolerance](#example-3) | Success |
| 4 | [Allowing only the exact time](#example-4) | Success |
| 5 | [NULL when there is no exact time](#example-5) | Success |
| 6 | [Interpolating the source at a tag set's reference time](#example-6) | Success |
| 7 | [Not designating the DATETIME target column](#example-7) | Expected error |
| 8 | [Using a string as the designated time axis is rejected](#example-8) | Expected error |

## 1. The Nearest Observation at a Tag Set's Reference Time {#example-1}

It finds the real observation nearest to the target time of 21 seconds. 18 seconds in the past is 3 seconds away and 22 seconds in the future is 1 second away, so the 484 at 22 seconds is selected. The tags were drawn from `METADATA` and placed on the left, so the result has as many rows as there are tags.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/tag-targets/01.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/tag-targets/01.json)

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

From the target time of 46 seconds, 44 and 48 seconds are both 2 seconds away, an equal distance. NEAREST chooses the earlier one on a tie, so the 1936 at 44 seconds comes out. Do not guess which side wins at equal distance; rely on this rule.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/tag-targets/02.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/tag-targets/02.json)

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

From the target time of 60 seconds the nearest observation is at 50 seconds, 10 seconds away, which exceeds `TOLERANCE 5s`. The value is NULL, but **the tag row does not disappear**. The machine can stay on screen with only its value shown as "no data". Widening the tolerance would make a value from 10 seconds ago look like the current one, so leaving it NULL is often the safer choice.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/tag-targets/03.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/tag-targets/03.json)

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

`TOLERANCE 0s` accepts readings only at the exact target time. There is a reading at 10 seconds, so the result is 100. Use this setting when an exact timestamp match is required.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/tag-targets/04.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/tag-targets/04.json)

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

With the same `TOLERANCE 0s` at 21 seconds, there is no exact reading and the result is NULL. Example 1 returned 484 at the same time. Only the tolerance changed. Both examples use actual readings. The tolerance determines whether to display a reading taken at another instant.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/tag-targets/05.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/tag-targets/05.json)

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

Querying the same 21 seconds with INTERPOLATE JOIN gives 444. That is the value computed at the 21-second point on the line joining the 324 at 18 seconds and the 484 at 22 seconds. The difference is that the 484 in example 1 is a real observation while this 444 is a computed value.

This interpolation joins **between source observations**. It is a different operation from [LINEAR](/dbms-v2/query/sample/linear-gap/), which interpolates the averages of SAMPLE buckets.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/tag-targets/06.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/tag-targets/06.json)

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

Even though the derived input has a DATETIME column named `TARGET_TIME`, it is rejected because there is no `TIMESTAMP()` declaration. That is because the time axis is never inferred from a column name alone. State which column is the reference time explicitly, as in `t TIMESTAMP(TARGET_TIME)`.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/tag-targets/07.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/tag-targets/07.json)

```sql
SELECT t.NAME FROM (SELECT NAME,FROM_TIMESTAMP(1798729221000000000) AS TARGET_TIME FROM TS13_MOTOR METADATA) t NEAREST JOIN TS13_MOTOR m ON t.NAME=m.NAME;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```


## 8. Using a String as the Designated Time Axis Is Rejected {#example-8}

`'2027-01-01'` is a string and cannot be used as a time axis. That is because a string can be parsed differently depending on the session's date format and time zone settings. Build a DATETIME with `FROM_TIMESTAMP` or `TO_DATE` and expose that.

[Download SQL](/assets/dbms-9.0/time-series-sql/sample/tag-targets/08.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/sample/tag-targets/08.json)

```sql
SELECT t.NAME FROM (SELECT NAME,'2027-01-01' AS TARGET_TIME FROM TS13_MOTOR METADATA) t TIMESTAMP(TARGET_TIME) NEAREST JOIN TS13_MOTOR m ON t.NAME=m.NAME;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```
