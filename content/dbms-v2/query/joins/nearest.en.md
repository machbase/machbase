---
type: dbms-v2
title: NEAREST JOIN · Closest reading
weight: 30
toc: true
original: /dbms/time-series-sql/joins/nearest/
description: When two collectors have misaligned clocks, choose the reading with the smallest time difference. It may come after the event.
---

{{< dbms_since "v9.0.0" >}}

{{< v2-lab "join" "Match motor readings to events with NEAREST" "nearest" >}}

At 21 seconds, NEAREST picks 484 from 22 seconds. ASOF picks 324 from 18 seconds. For a root cause analysis that must exclude later readings, use ASOF.

NEAREST looks on both sides of the event for the same device and picks the reading with the smallest **absolute time difference**. It uses the value as measured. Around an abrupt change such as a shutdown, a reading one second later may be close in time but may tell you little about the state before the stop.

- For the last reading up to the alarm, use [ASOF](/dbms-v2/query/joins/asof/).
- To exclude the alarm time itself, use [LT](/dbms-v2/query/joins/lt/).
- For a comparison across both sides, use NEAREST. A late reading may change the next query's selection.

On an equal time difference it selects **the earlier one first** (example 6). That earlier-first rule is about "which time to pick", and is separate from the TIE policy for when several rows share the same time (examples 7 and 8).

`TOLERANCE 5s` allows up to 5 seconds in each direction, past and future. Omitting it selects the nearest observation with no limit on the time difference. A real observation whose value happens to be NULL can be told apart from a non-match with no candidate using the provenance information of [SOURCE and PROVENANCE](/dbms-v2/query/provenance/).

The full definition of the writing order and argument restrictions is in [the full BNF of time-series JOIN, TIMESTAMP, and TIE](/dbms-v2/sql/syntax/time-series-join-syntax/).

Review the [shared setup and cleanup steps](/dbms-v2/query/#exercise-setup). Run `setup.sql` before trying the SQL below.

If there is a reading one second before and one second after the reference time, `TOLERANCE 1s` selects the earlier one. The readings are two seconds apart, so `INTERPOLATE JOIN` with `MAX GAP 1s` returns NULL. [Compare results](/dbms-v2/query/joins/interpolate/#nearest-or-interpolate)

## Choose an example {#choose-an-example}

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [A 5-second tolerance on the common data](#example-1) | Success |
| 2 | [An exact time and a 0-second tolerance](#example-2) | Success |
| 3 | [The inclusive boundary of a 2-second tolerance](#example-3) | Success |
| 4 | [A query with the tolerance omitted](#example-4) | Success |
| 5 | [Restricting the selected result with the final WHERE](#example-5) | Success |
| 6 | [The earlier observation wins at equal distance](#example-6) | Success |
| 7 | [FIRST selection by logical order at the same time](#example-7) | Success |
| 8 | [LAST selection by logical order at the same time](#example-8) | Success |
| 9 | [The default TIE ERROR diagnoses a duplicate](#example-9) | Expected error |
| 10 | [A LOG input with no time axis is rejected](#example-10) | Expected error |

## 1. A 5-Second Tolerance on the Common Data {#example-1}

Comparing with [ASOF example 1](/dbms-v2/query/joins/asof/#example-1) shows the effect of looking into the future. The 21-second event selects the 484 at 22 seconds in the future (1 second away), closer than the 18 seconds in the past (3 seconds away), and the 41-second event likewise selects the 1764 at 42 seconds. For the 46-second event, 44 and 48 seconds are both 2 seconds away, so it picks the earlier 1936 at 44 seconds. The 60-second event's nearest observation is only the one at 50 seconds, which exceeds the tolerance, so it is NULL.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/nearest/01.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/nearest/01.json)

```sql
SELECT e.ID AS EVENT_ID,CAST((TO_TIMESTAMP(e.TIME)-1798729200000000000)/1000000000 AS LONG) AS EVENT_S,
 m.ID AS MOTOR_ID,CAST((TO_TIMESTAMP(m.TIME)-1798729200000000000)/1000000000 AS LONG) AS MOTOR_S,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e NEAREST JOIN TS13_MOTOR m ON e.NAME=m.NAME
TOLERANCE 5s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

The result is **6 rows**.

| EVENT_ID | EVENT_S | MOTOR_ID | MOTOR_S | MOTOR_VALUE |
| --- | --- | --- | --- | --- |
| 1 | 10 | 104 | 10 | 100 |
| 2 | 21 | 108 | 22 | 484 |
| 3 | 30 | 111 | 30 | 900 |
| 4 | 41 | 115 | 42 | 1764 |
| 5 | 46 | 116 | 44 | 1936 |
| 6 | 60 | NULL | NULL | NULL |


## 2. An Exact Time and a 0-Second Tolerance {#example-2}

`TOLERANCE 0s` allows only an observation at exactly the same time. Only the 10- and 30-second events find an observation in the same second, and the rest are NULL. Unlike LT, NEAREST accepts the same time as a candidate, so the result does not come out entirely NULL. Compare this with [LT example 2](/dbms-v2/query/joins/lt/#example-2).

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/nearest/02.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/nearest/02.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e NEAREST JOIN TS13_MOTOR m ON e.NAME=m.NAME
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

The tolerance boundary is inclusive. The 46-second event selects the 44-second observation, 2 seconds away. For the 21- and 41-second events the future side is 1 second away and falls within 2 seconds. Only the 60-second event, 10 seconds away, is excluded and NULL.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/nearest/03.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/nearest/03.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e NEAREST JOIN TS13_MOTOR m ON e.NAME=m.NAME
TOLERANCE 2s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

The result is **6 rows**.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 104 | 100 |
| 2 | 108 | 484 |
| 3 | 111 | 900 |
| 4 | 115 | 1764 |
| 5 | 116 | 1936 |
| 6 | NULL | NULL |


## 4. A Query with the Tolerance Omitted {#example-4}

Omitting TOLERANCE removes the distance limit, so every event receives a value. The 60-second event selects the 2500 at 50 seconds, 10 seconds away. With no limit even a very distant observation fills in as the "nearest" value, so specify a tolerance in analyses where the distance itself matters.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/nearest/04.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/nearest/04.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e NEAREST JOIN TS13_MOTOR m ON e.NAME=m.NAME

WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

The result is **6 rows**.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 104 | 100 |
| 2 | 108 | 484 |
| 3 | 111 | 900 |
| 4 | 115 | 1764 |
| 5 | 116 | 1936 |
| 6 | 118 | 2500 |


## 5. Restricting the Selected Result with the Final WHERE {#example-5}

The final WHERE is applied after selection finishes. In example 4 the 100 and 484 picked by events 1 and 2 are filtered out by `m.VALUE>500`, leaving 4 rows. Another candidate satisfying the predicate is not sought in their place, so the two events do not become NULL — they disappear.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/nearest/05.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/nearest/05.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e NEAREST JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE e.NAME='edu27_main' AND m.VALUE>500 ORDER BY e.ID;
```

The result is **4 rows**.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 3 | 111 | 900 |
| 4 | 115 | 1764 |
| 5 | 116 | 1936 |
| 6 | 118 | 2500 |


## 6. The Earlier Observation Wins at Equal Distance {#example-6}

Query the event at 46 seconds alone to check the tie rule. The readings at 44 and 48 seconds are both 2 seconds away. The earlier one wins, giving 1936 at 44 seconds. These are different timestamps. Equal distance alone cannot trigger `TIE ERROR`.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/nearest/06.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/nearest/06.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE FROM TS13_EVENT e NEAREST JOIN TS13_MOTOR m ON e.NAME=m.NAME TOLERANCE 5s WHERE e.ID=5 ORDER BY e.ID;
```

The result is **1 rows**.

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 5 | 116 | 1936 |


## 7. FIRST Selection by Logical Order at the Same Time {#example-7}

At 18 seconds, `TS13_TIES` has SEQ 1 (324) and SEQ 2 (325). The subquery on the right first filters out 22 seconds by keeping times below 20 seconds. That leaves 18 seconds as the closest timestamp to the alarm at 21 seconds. Two rows share that time, so they need an ordering rule. Without the filter, 22 seconds would win and the duplicates at 18 seconds would never be compared. `TIE FIRST BY r.SEQ` picks 324, the lower sequence number's value. Choosing the nearest time and picking a row at that time are separate steps.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/nearest/07.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/nearest/07.json)

```sql
SELECT e.ID AS EVENT_ID,r.VALUE AS READING
FROM TS13_EVENT e NEAREST JOIN (SELECT * FROM TS13_TIES WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME) ON e.NAME=r.NAME
TOLERANCE 5s TIE FIRST BY r.SEQ WHERE e.ID=2;
```

The result is **1 rows**.

| EVENT_ID | READING |
| --- | --- |
| 2 | 324 |


## 8. LAST Selection by Logical Order at the Same Time {#example-8}

`TIE LAST BY r.SEQ` selects the larger SEQ, 325, from the same 18-second group. The basis is the value of the designated ordering key, not the magnitude of VALUE or the INSERT order.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/nearest/08.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/nearest/08.json)

```sql
SELECT e.ID AS EVENT_ID,r.VALUE AS READING
FROM TS13_EVENT e NEAREST JOIN (SELECT * FROM TS13_TIES WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME) ON e.NAME=r.NAME
TOLERANCE 5s TIE LAST BY r.SEQ WHERE e.ID=2;
```

The result is **1 rows**.

| EVENT_ID | READING |
| --- | --- |
| 2 | 325 |


## 9. The Default TIE ERROR Diagnoses a Duplicate {#example-9}

With no TIE specified the default is `TIE ERROR`. There are two candidates at 18 seconds, so rather than picking one arbitrarily it reports an error. Specify FIRST or LAST with a unique ordering key, as in examples 7 and 8.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/nearest/09.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/nearest/09.json)

```sql
SELECT r.VALUE FROM TS13_EVENT e NEAREST JOIN (SELECT * FROM TS13_TIES WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME) ON e.NAME=r.NAME WHERE e.ID=2;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

{{< dbms_version_status "changed" "v9.0.0" >}}

```text
[ERR-02391: E_TIE_CONFLICT: NEAREST JOIN found multiple rows with the same key and timestamp. Specify TIE FIRST BY or TIE LAST BY with a unique ordering key.]
```

At equal distances the earlier time wins. Use a rule such as `TIE LAST BY r.SEQ` to select one of several observations at that time. [Resolve ties](/dbms-v2/troubleshooting/tie-conflict/#resolve)

<details>
<summary>Earlier diagnostic · ERR-02037 / SQLSTATE 42804</summary>

```text
Function [E_TIE_CONFLICT] argument data type does not match.
```

[Compatibility with earlier servers](/dbms-v2/troubleshooting/tie-conflict/#compatibility)

</details>

## 10. A LOG Input with No Time Axis Is Rejected {#example-10}

`TS13_TIES` is a LOG table and does have a column named TIME, but a name alone does not make a time axis. LOG and derived queries must declare which column is the time axis explicitly with `TIMESTAMP(TIME)`. Declaring it as in example 7 makes it run normally.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/nearest/10.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/nearest/10.json)

```sql
SELECT e.ID,r.VALUE FROM TS13_EVENT e NEAREST JOIN TS13_TIES r ON e.NAME=r.NAME;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```
