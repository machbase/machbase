---
type: dbms-v2
title: INTERPOLATE JOIN · Estimate between readings
weight: 40
toc: true
original: /dbms/time-series-sql/joins/interpolate/
description: Estimate a missing value from the readings on either side. Limit the gap to avoid interpolating over long sensor outages.
---

{{< dbms_since "v9.0.0" >}}

{{< v2-lab "join" "Match motor readings to events with INTERPOLATE" "interpolate" >}}

Select 21 seconds on the chart and change `MAX GAP` from 3 to 4 seconds. If no reading exists at the event time, connect the preceding and following readings for the same device with a straight line to estimate the value.

| Step | Calculation for this alarm |
|---|---|
| Find the surrounding readings | 324 at 18 s and 484 at 22 s |
| Compare their gap with the limit | `22 − 18 = 4 s`. With a 3-second limit, stop here and return NULL. |
| Locate the alarm within the interval | `(21 − 18) ÷ (22 − 18) = 3/4` |
| Interpolate if the limit is at least 4 s | `324 + (484 − 324) × 3/4 = 444` |

The sample signal is the number of seconds squared. Interpolation draws a **straight line** between two readings, so the estimate is 444 even though 21 squared is 441. For continuous signals such as temperature or pressure, check the [provenance](/dbms-v2/query/provenance/#example-5) to tell estimated and measured values apart. For discrete states such as open or closed, use ASOF or LT to get the previous reading.

`MAX GAP` is a limit on **the whole time difference between the two measurements on either side**. It is not a radius measured outward from the reference time, so although the 21-second reference is 3 and 1 seconds from them, what is checked is the 4 seconds between the two measurements. A gap equal to the boundary is allowed (example 2).

When a measurement exists at exactly the same time, that value is used and no second measurement is needed. With no exact match, if a measurement on one side is missing or the gap is too large, the result is NULL. It never extrapolates by extending an end value.

```text
09:59:59        10:00:00        10:00:01
   ●───────────────┼───────────────●
  V=10            V=?            V=14
   └────────────── 2 s ────────────┘
```

The reference time, 10:00:00, lies midway between the readings. With `MAX GAP 2s`, the result is `10 + (14 - 10) × 1/2 = 12`. With `MAX GAP 1s`, the result is NULL. Each reading is one second from the reference time, but they are two seconds apart.

[TAG lab](#tag-interpolation) · [Execution plan](#endpoint-range) · [Time filters](#prefilter)

[Identify a device within its factory](#factory-device) · [Derived integer keys](#derived-integer-key)

Resolve ties at the exact time if it exists. Otherwise check each endpoint separately. In `ERR-02391`, `left endpoint` means the observation at or before the reference time and `right endpoint` the later one. `MAX GAP` limits the interval. `TIE` selects a candidate at each endpoint. [Resolve ties](/dbms-v2/troubleshooting/tie-conflict/#resolve)

## Types and Input Scope {#types-and-input-scope}

| Readings on both sides | Interpolated value |
|---|---|
| Integer types, FLOAT, DOUBLE | DOUBLE |
| DECIMAL | Preserves the number of integer digits and extends the fractional part |
| Numeric arrays of the same actual length | DOUBLE array interpolated element by element |
| A required value is NULL at either end | NULL for that value |
| string | Cannot interpolate |

The outputs you can reference directly from the right-hand side are limited to those listed in `COLUMNS` (example 8). That is because columns that are not interpolated are never brought along implicitly. When filtering the right input by time, [retain observations on both sides](#prefilter) of the reference interval.

The full definition of the writing order and argument restrictions is in [the full BNF of time-series JOIN, TIMESTAMP, and TIE](/dbms-v2/sql/syntax/time-series-join-syntax/).

### Choose an exercise {#choose-an-exercise}

| What to check | Setup |
|---|---|
| [Interpolated values and MAX GAP](#example-1) | Run the [shared setup.sql](/dbms-v2/query/#exercise-setup) once for examples 1–8 |
| [Device IDs within each plant](#factory-device) | Prepare separate REQUESTS4720 and OBSERVATIONS4720 tables |
| [Calculated integer keys](#derived-integer-key) | Use a CSV file the server can read and a separate KEYS4720 table |
| [TAG time boundaries and ties](#tag-interpolation) | Use the dedicated setup for the DOC_GAP tables |

The ARRAYs at the two endpoints must have the same actual element count. Even with the same declared bound, differing actual lengths return an interpolation error. Arrays of equal length are interpolated element by element, and the positions of NULL elements are preserved.

### Interpolate across integer types {#integer-keys}

In Machbase 9.0 Standard Edition, `INTERPOLATE JOIN` can compare integer keys of different types directly. For example, join an `INTEGER` request ID to a `LONG` observation ID with `ON L.DEVICE_ID = R.DEVICE_ID`.

For in-memory matching, direct equality between columns of the following six types can narrow the candidates. These are `ON` key types. Choose the measurement type in `COLUMNS` separately.

| Bytes | Signed | Unsigned |
|---:|---|---|
| 2 | `SHORT` | `USHORT` |
| 4 | `INTEGER` | `UINTEGER` |
| 8 | `LONG` | `ULONG` |

An `INTEGER` 7 matches a `UINTEGER` 7. Negative values never match unsigned values. Equal bit patterns do not make different numbers equal. A NULL key matches nothing, including another NULL.

Narrowing with `CAST(R.DEVICE_ID AS INTEGER)` can lose large IDs. Preserve the [full integer range](/dbms-v2/sql/types/#integer-join-key). [TAG time index probes](#endpoint-range) have separate requirements.

### Identify a device within its factory {#factory-device}

[Integer key interpolation lab](/assets/dbms-v2/en/9.0/time-series-sql/interpolate-key/samples.zip) · [01-setup.sql](/assets/dbms-9.0/time-series-sql/interpolate-key/01-setup.sql) · [02-mixed-key.sql](/assets/dbms-9.0/time-series-sql/interpolate-key/02-mixed-key.sql) · [04-cleanup.sql](/assets/dbms-9.0/time-series-sql/interpolate-key/04-cleanup.sql)

Both plant 1 and plant 2 use device ID 7. Include the plant ID in the comparison to avoid mixing readings from different plants. This exercise is independent of examples 1–8 and the TAG exercise. Use a practice database where neither table exists.

| Key | REQUESTS4720 | OBSERVATIONS4720 |
|---|---|---|
| `FACTORY_ID` | SHORT | LONG |
| `DEVICE_ID` | INTEGER | UINTEGER |

`FROM_TIMESTAMP` takes nanoseconds. For example, 10,000,000 represents 10 ms.

```sql
CREATE LOG TABLE REQUESTS4720 (
    ID INTEGER, FACTORY_ID SHORT, DEVICE_ID INTEGER, TM DATETIME
);
CREATE LOG TABLE OBSERVATIONS4720 (
    FACTORY_ID LONG, DEVICE_ID UINTEGER, TM DATETIME, SEQ INTEGER, V DOUBLE
);

INSERT INTO REQUESTS4720 VALUES (1, 1, 7, FROM_TIMESTAMP(10000000));
INSERT INTO REQUESTS4720 VALUES (2, 1, 7, FROM_TIMESTAMP(20000000));
INSERT INTO REQUESTS4720 VALUES (3, 3, 7, FROM_TIMESTAMP(10000000));
INSERT INTO OBSERVATIONS4720 VALUES (1, 7, FROM_TIMESTAMP(0), 1, 10);
INSERT INTO OBSERVATIONS4720 VALUES (1, 7, FROM_TIMESTAMP(20000000), 2, 26);
INSERT INTO OBSERVATIONS4720 VALUES (1, 7, FROM_TIMESTAMP(20000000), 3, 30);
INSERT INTO OBSERVATIONS4720 VALUES (2, 7, FROM_TIMESTAMP(10000000), 4, 99);
EXEC TABLE_FLUSH(REQUESTS4720);
EXEC TABLE_FLUSH(OBSERVATIONS4720);
```

Factory 1 has two observations for device 7 at 20 ms. `TIE LAST BY R.SEQ` selects value 30 from the highest sequence number, 3.

```text
FACTORY_ID  DEVICE_ID     0 ms       10 ms       20 ms
     1          7          10 ─────────?────────── 30 (SEQ 3)
     2          7                      99
```

```sql
SELECT L.ID, R.V
FROM REQUESTS4720 L TIMESTAMP(TM)
INTERPOLATE JOIN OBSERVATIONS4720 R TIMESTAMP(TM)
ON L.FACTORY_ID = R.FACTORY_ID AND L.DEVICE_ID = R.DEVICE_ID
COLUMNS(R.V) MAX GAP 20ms TIE LAST BY R.SEQ
ORDER BY L.ID;
```

| ID | V | Selection Criteria |
|---:|---:|---|
| 1 | 20 | Interpolate between the readings for factory 1. The 99 at 10 ms belongs to factory 2. |
| 2 | 30 | The time matches exactly at 20 ms. Use the reading with SEQ 3. |
| 3 | NULL | No observation matches factory 3. Keep the request row. |

The gap equals `MAX GAP 20ms` and is allowed. At 10 ms the calculation is `10 + (30 - 10) × 10 / 20 = 20`. Drop the two tables created for this example when finished.

```sql
DROP TABLE REQUESTS4720;
DROP TABLE OBSERVATIONS4720;
```

### Compute a bucket key in a derived input {#derived-integer-key}

[03-derived-key.sql](/assets/dbms-9.0/time-series-sql/interpolate-key/03-derived-key.sql) · [Expected results](/assets/dbms-9.0/time-series-sql/interpolate-key/expected.json)

You can compare integer columns computed in two derived tables directly with `ON L.K = R.K`. If every predicate is a direct equality between integer columns and predicates are combined with `AND`, the engine can use the keys together to narrow the candidates.

`03-derived-key.sql` is a standalone exercise. Extract the ZIP into the empty directory `/srv/dfq/interpolate-key` on the database server. Check `keys.csv` and [read access to the server path](/dbms-v2/files/read/operations/#load-access). Start with a practice database where `KEYS4720` does not exist. The script loads data, runs the query below, and drops the table.

```sql
SELECT L.SEQ, R.V
FROM (
    SELECT SEQ, TS, CAST(FLOOR(SEQ/30.0) AS INTEGER) AS K
    FROM KEYS4720
) L TIMESTAMP(TS)
INTERPOLATE JOIN (
    SELECT TS, V, SEQ, CAST(FLOOR(SEQ/30.0) AS LONG) AS K
    FROM KEYS4720
) R TIMESTAMP(TS)
ON L.K = R.K
COLUMNS(R.V) MAX GAP 30s TIE LAST BY R.SEQ
ORDER BY L.SEQ;
```

In this file, `SEQ` increases by one every second, so `FLOOR(SEQ/30.0)` identifies a 30-second interval. For example, sequence number 29 has key 0, and 30 has key 1. If sampling intervals vary, the sequence number alone cannot identify the time interval.

Both inputs read the same table. All 3,601 requests have an exact match and `V = SEQ`. [Key distribution and cost](/dbms-v2/operations/tuning/performance-query-tuning/#interpolate-key-cost) · [UTC and clock errors](/dbms-v2/query/provenance/#interpolate-clock)

## Choose an example {#choose-an-example}

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [Interpolating source observations on the common data](#example-1) | Success |
| 2 | [A gap equal to MAX GAP is allowed](#example-2) | Success |
| 3 | [Interpolation beyond the maximum gap is NULL](#example-3) | Success |
| 4 | [An exact match returns without the other endpoint](#example-4) | Success |
| 5 | [Element-wise interpolation of ARRAY and DECIMAL](#example-5) | Success |
| 6 | [The left side is kept even with an empty right-hand input](#example-6) | Success |
| 7 | [A MAX GAP of 0 is rejected](#example-7) | Expected error |
| 8 | [Selecting right-hand state outside COLUMNS is rejected](#example-8) | Expected error |

## 1. Interpolating Source Observations on the Common Data {#example-1}

At 10 and 30 seconds the query uses the exact readings of 100 and 900. It estimates 444 at 21 seconds from 18 s (324) and 22 s (484), 1684 at 41 seconds from 38 s (1444) and 42 s (1764), and 2120 at 46 seconds from 44 s (1936) and 48 s (2304). At 60 seconds there is no later reading, so the result is NULL. Even a 120-second gap limit cannot extend the last reading at 50 seconds into the future.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/interpolate/01.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/interpolate/01.json)

```sql
SELECT e.ID AS EVENT_ID,CAST((TO_TIMESTAMP(e.TIME)-1798729200000000000)/1000000000 AS LONG) AS EVENT_S,m.VALUE AS INTERPOLATED_VALUE
FROM TS13_EVENT e WITH SOURCE(ID(ID))
INTERPOLATE JOIN TS13_MOTOR m WITH SOURCE(ID(ID))
ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 120s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

The result is **6 rows**.

| EVENT_ID | EVENT_S | INTERPOLATED_VALUE |
| --- | --- | --- |
| 1 | 10 | 100 |
| 2 | 21 | 444 |
| 3 | 30 | 900 |
| 4 | 41 | 1684 |
| 5 | 46 | 2120 |
| 6 | 60 | NULL |


## 2. A Gap Equal to MAX GAP Is Allowed {#example-2}

The gaps of the three pairs used for interpolation are 18 to 22, 38 to 42, and 44 to 48 seconds, all exactly 4 seconds. `MAX GAP 4s` includes the boundary, so the result matches example 1. Use this example as the reference when checking whether a boundary value is inclusive.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/interpolate/02.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/interpolate/02.json)

```sql
SELECT e.ID AS EVENT_ID,m.VALUE AS INTERPOLATED_VALUE
FROM TS13_EVENT e WITH SOURCE(ID(ID))
INTERPOLATE JOIN TS13_MOTOR m WITH SOURCE(ID(ID))
ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 4s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

The result is **6 rows**.

| EVENT_ID | INTERPOLATED_VALUE |
| --- | --- |
| 1 | 100 |
| 2 | 444 |
| 3 | 900 |
| 4 | 1684 |
| 5 | 2120 |
| 6 | NULL |


## 3. Interpolation beyond the Maximum Gap Is NULL {#example-3}

Reducing it to `MAX GAP 3s` puts all three 4-second pairs beyond the limit, making 21, 41, and 46 seconds NULL. The 10 and 30 seconds, by contrast, have measurements at the same times, need no second measurement, and survive unchanged. To avoid forcing interpolation across sparsely measured spans, set `MAX GAP` to match the actual collection period.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/interpolate/03.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/interpolate/03.json)

```sql
SELECT e.ID AS EVENT_ID,m.VALUE AS INTERPOLATED_VALUE
FROM TS13_EVENT e WITH SOURCE(ID(ID))
INTERPOLATE JOIN TS13_MOTOR m WITH SOURCE(ID(ID))
ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 3s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

The result is **6 rows**.

| EVENT_ID | INTERPOLATED_VALUE |
| --- | --- |
| 1 | 100 |
| 2 | NULL |
| 3 | 900 |
| 4 | NULL |
| 5 | NULL |
| 6 | NULL |


## 4. An Exact Match Returns without the Other Endpoint {#example-4}

Even reducing `MAX GAP` to 1 nanosecond, the 10-second event still receives 100. That is because a measurement at the same time needs no interpolation, so no second measurement is sought. `MAX GAP` is a limit that applies only when interpolation is actually needed.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/interpolate/04.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/interpolate/04.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e INTERPOLATE JOIN TS13_MOTOR m ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 1ns WHERE e.ID=1;
```

The result is **1 rows**.

| ID | VALUE |
| --- | --- |
| 1 | 100 |


## 5. Element-Wise Interpolation of ARRAY and DECIMAL {#example-5}

It interpolates not only numeric scalars but numeric ARRAYs and DECIMALs too. ID 1 is midway between 0 and 2 seconds, so V is 22, between 20 and 24, the ARRAY is `[1.0, 11.0]`, interpolating `[0,10]` and `[2,12]` element by element, and the DECIMAL is 22.5, between 20.50 and 24.50. ID 2 sits at the 3-second point between 2 and 5 seconds, so its V is 26.

ID 3 is at 9 seconds, past the last measurement at 5 seconds, so it has no right endpoint, and ID 4 has K of 2 with no matching right-hand input, so both are NULL. Integers and ARRAYs are promoted into the DOUBLE family, and DECIMAL keeps its integer digits while its precision is widened.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/interpolate/05.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/interpolate/05.json)

```sql
SELECT l.ID,r.V,r.AR,r.D FROM TS13_REF l TIMESTAMP(TIME) WITH SOURCE(ID(ID)) INTERPOLATE JOIN TS13_RAW r TIMESTAMP(TIME) WITH SOURCE(ID(ID)) ON l.K=r.K COLUMNS(r.V,r.AR,r.D) MAX GAP 4s ORDER BY l.ID;
```

The result is **4 rows**.

| ID | V | AR | D |
| --- | --- | --- | --- |
| 1 | 22 | [1.0, 11.0] | 22.500000000000000 |
| 2 | 26 | [3.0, 13.0] | 26.500000000000000 |
| 3 | NULL | NULL | NULL |
| 4 | NULL | NULL | NULL |


## 6. The Left Side Is Kept Even with an Empty Right-Hand Input {#example-6}

The right-hand input is filtered with `ID<0` so that not one row remains. The left-hand events are still kept, with only their values NULL. When there is no evidence to interpolate from, nothing is quietly substituted with 0 or the preceding value.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/interpolate/06.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/interpolate/06.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e INTERPOLATE JOIN (SELECT NAME,TIME,ID,VALUE FROM TS13_MOTOR WHERE ID<0) m TIMESTAMP(TIME) ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 4s WHERE e.ID=2;
```

The result is **1 rows**.

| ID | VALUE |
| --- | --- |
| 2 | NULL |


## 7. A MAX GAP of 0 Is Rejected {#example-7}

`MAX GAP` must be greater than 0. A 0 means there is no span in which interpolation is allowed and is rejected. Use a positive fixed duration such as `5m`, or give a positive integer nanosecond expression in parentheses.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/interpolate/07.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/interpolate/07.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e INTERPOLATE JOIN TS13_MOTOR m ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 0s;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2379 - INTERPOLATE JOIN MAX GAP requires a positive fixed duration, such as 5m, or a positive integer nanosecond expression in parentheses.
```


## 8. Selecting Right-Hand State outside COLUMNS Is Rejected {#example-8}

It is rejected because `COLUMNS(m.VALUE)` lists only VALUE while the SELECT also queries `m.ID`. That is because an interpolated value has no source row it can point to and say "it came from this row". It is computed between two measurements, so no single ID can be attached to it. When you need a column that cannot be interpolated, such as a status code, query it separately with [ASOF](/dbms-v2/query/joins/asof/) or [LT](/dbms-v2/query/joins/lt/).

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/interpolate/08.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/joins/interpolate/08.json)

```sql
SELECT e.ID,m.ID,m.VALUE FROM TS13_EVENT e INTERPOLATE JOIN TS13_MOTOR m ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 4s;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2378 - Column (m.ID) is unavailable after INTERPOLATE JOIN. Use an output column from COLUMNS or a supported join key.
```

## Interpolate one sensor in a TAG table {#tag-interpolation}

[TAG interpolation lab](/assets/dbms-v2/en/9.0/time-series-sql/tag-interpolate/samples.zip) · [01-setup.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/01-setup.sql) · [02-basic.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/02-basic.sql)

Find the reading of sensor A at two times in Machbase 9.0 Standard Edition. This lab is independent of examples 1–8. In a fresh lab database run either `01-setup.sql` or the setup SQL below once. Choose different names if the tables already exist.

```sql
CREATE LOG TABLE DOC_GAP_CLOCK (ts DATETIME);
CREATE TAG TABLE DOC_GAP_SENSOR (
    name VARCHAR(32) PRIMARY KEY,
    ts DATETIME BASETIME,
    v DOUBLE SUMMARIZED,
    seq LONG
) TAG_DUPLICATE_CHECK_DURATION=0;

INSERT INTO DOC_GAP_CLOCK VALUES ('2026-12-16 10:00:00');
INSERT INTO DOC_GAP_CLOCK VALUES ('2026-12-16 10:05:00');
INSERT INTO DOC_GAP_SENSOR VALUES ('A', '2026-12-16 09:59:59', 10, 1);
INSERT INTO DOC_GAP_SENSOR VALUES ('A', '2026-12-16 10:00:01', 14, 2);
INSERT INTO DOC_GAP_SENSOR VALUES ('A', '2026-12-16 10:04:59', 20, 3);
INSERT INTO DOC_GAP_SENSOR VALUES ('A', '2026-12-16 10:05:01', 26, 4);
EXEC TABLE_FLUSH(DOC_GAP_SENSOR);
```

`DOC_GAP_CLOCK` contains only reference times. `'A' AS ka` supplies the same sensor name for each row, and `ON c.ka = s.name` matches observations for tag A.

```sql
SELECT c.ts, s.v
FROM (SELECT ts, 'A' AS ka FROM DOC_GAP_CLOCK) c TIMESTAMP(ts)
INTERPOLATE JOIN DOC_GAP_SENSOR s TIMESTAMP(ts)
ON c.ka = s.name
COLUMNS(s.v) MAX GAP 2s TIE LAST BY s.seq
ORDER BY c.ts;
```

`TIMESTAMP(ts)` sets the time axis for each input. `COLUMNS(s.v)` selects the value to interpolate. For duplicate observations at the same time, `TIE LAST BY s.seq` selects the highest sequence number.

| Reference time | Observed values | MAX GAP 2s | MAX GAP 1s |
|---|---|---:|---:|
| 10:00:00 | 10, 14 | 12 | NULL |
| 10:05:00 | 20, 26 | 23 | NULL |

`02-basic.sql` runs both conditions in turn. Both reference rows remain even when you reduce the gap to one second.

### Check time index probes {#endpoint-range}

When keys of matching types are joined by equality on the right TAG name and the time index can use both bounds, Machbase can probe both sides of the reference time. A string literal projected directly on the left qualifies. Check the plan for keys computed by functions or expressions.

1. Use the observed value at the exact time if available.
2. Otherwise, initially search up to MAX GAP in each direction.
3. Check the actual gap between the observations to decide whether to interpolate.

If one side has no candidate, the engine may extend the search on that side to check for ties and identify the nearest source observation. Row counts vary with observation density and duplicates.

[03-explain.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/03-explain.sql)

Prefix the SELECT above with `EXPLAIN FULL`. Look for `TIME JOIN INDEX ENDPOINT RANGE` or `TIME JOIN INDEX ENDPOINT RANGE REPLAY`. The following excerpt is from this example with `MAX GAP 2s`.

```text
PROBES=6 RHS_ROWS=4
```

For each of two reference times, the query checks for an exact match, an earlier reading, and a later reading, making six lookups. It reads four actual rows from the right input. See the [execution plan for large TAG queries](/dbms-v2/operations/tuning/performance-query-tuning/#tag-interpolate-plan).

### Limit the time range of the right input {#prefilter}

First check the plan without an additional time filter. For a manual filter, include both ends from the earliest reference time minus MAX GAP through the latest reference time plus MAX GAP.

| Reference time | Observation to keep | Boundary with `MAX GAP 2s` |
|---|---|---|
| 10:00:00 | 09:59:59 | 09:59:58 |
| 10:05:00 | 10:05:01 | 10:05:02 |

In this example the following `BETWEEN` on the right TAG base time limits interpolation candidates. Keeping both observations gives 12 and 23.

```sql
SELECT c.ts, s.v
FROM (SELECT ts, 'A' AS ka FROM DOC_GAP_CLOCK) c TIMESTAMP(ts)
INTERPOLATE JOIN DOC_GAP_SENSOR s TIMESTAMP(ts)
ON c.ka = s.name
COLUMNS(s.v) MAX GAP 2s TIE LAST BY s.seq
WHERE s.ts BETWEEN '2026-12-16 09:59:58' AND '2026-12-16 10:05:02'
ORDER BY c.ts;
```

You can also apply these bounds in a subquery on the right input.

```sql
SELECT c.ts, s.v
FROM (SELECT ts, 'A' AS ka FROM DOC_GAP_CLOCK) c TIMESTAMP(ts)
INTERPOLATE JOIN (
    SELECT name, ts, v, seq FROM DOC_GAP_SENSOR
    WHERE ts BETWEEN '2026-12-16 09:59:58' AND '2026-12-16 10:05:02'
) s TIMESTAMP(ts)
ON c.ka = s.name
COLUMNS(s.v) MAX GAP 2s TIE LAST BY s.seq
ORDER BY c.ts;
```

This range preserves 12 and 23. Limiting the input to 10:00:00 through 10:05:00 removes the preceding observation for the first row and the following one for the last row. Both values become NULL.

A manual filter removes potential source rows. Keep distant observations too if you want to check for `TIE` errors from duplicates at those times or inspect their [provenance](/dbms-v2/query/provenance/#gap-sources).

| Filter in this lab | Plan | 10:00:00 | 10:05:00 |
|---|---|---:|---:|
| Automatic probes | `TIME JOIN INDEX ENDPOINT RANGE REPLAY` | 12 | 23 |
| `WHERE s.ts BETWEEN …` | `TIME JOIN INDEX ENDPOINT RANGE REPLAY` | 12 | 23 |
| Right input subquery | `TIME JOIN` | 12 | 23 |

Both filters include 09:59:58 through 10:05:02. Other right-side columns and other joins can behave differently. To filter the interpolated results, put the interpolation in a subquery and filter in an outer SELECT.

[04-prefilter.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/04-prefilter.sql)

### Compare the nearest observation with interpolation {#nearest-or-interpolate}

```sql
SELECT c.ts, s.v
FROM (SELECT ts, 'A' AS ka FROM DOC_GAP_CLOCK) c TIMESTAMP(ts)
NEAREST JOIN DOC_GAP_SENSOR s TIMESTAMP(ts)
ON c.ka = s.name
TOLERANCE 1s TIE LAST BY s.seq
ORDER BY c.ts;
```

| Condition | 10:00:00 | 10:05:00 |
|---|---:|---:|
| `NEAREST` · `TOLERANCE 1s` | 10 | 20 |
| `INTERPOLATE` · `MAX GAP 1s` | NULL | NULL |
| `INTERPOLATE` · `MAX GAP 2s` | 12 | 23 |

At equal distances [NEAREST](/dbms-v2/query/joins/nearest/#example-6) prefers the earlier time. `TIE` resolves multiple observations at the same time.

[05-nearest.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/05-nearest.sql) ·
[06-boundaries.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/06-boundaries.sql) ·
[07-tie.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/07-tie.sql)

In `06-boundaries.sql` the first row matches exactly and returns 10. The other rows return NULL because a side is missing, the gap is too wide, the key is NULL or one value is NULL.

A `SUMMARIZED` column rejects NULL. The script therefore uses a separate LOG table, `DOC_GAP_NULL`, on the right to demonstrate a NULL observation value. The interpolated value is NULL.

`07-tie.sql`, readings 10 and 12 at the same time for tag C have sequence numbers 7 and 8. Interpolating with the later value 14 gives 12 with `TIE FIRST BY s.seq` and 13 with `TIE LAST BY s.seq`.

[08-performance.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/08-performance.sql) ·
[09-cleanup.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/09-cleanup.sql)

`08-performance.sql` is optional and uses its own data. After the basic exercise, review the names in `09-cleanup.sql` and drop only the two tables you created.
