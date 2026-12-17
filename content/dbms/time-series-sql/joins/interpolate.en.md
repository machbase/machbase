---
type: docs
title: '14.1.4 INTERPOLATE JOIN: Linear Interpolation between Measurements'
weight: 40
toc: true
aliases:
  - /dbms-9.0/time-series-sql/joins/interpolate/
---

{{< dbms_since "v9.0.0" >}}

The three preceding JOINs **pick** one stored observation.
INTERPOLATE JOIN **computes** a value from the two measurements that straddle the reference time.
Use it to estimate the value at an event time in a continuously varying signal such as temperature
or pressure.

The returned value is computed, not a stored observation.
Mixed in with source observations, "a value that was never measured" can look like a measurement,
so use [SOURCE and PROVENANCE](../../provenance/) alongside when you must tell which rows are
interpolated.
Do not use it on signals that have no intermediate values, such as a status code or whether a valve
is open; use ASOF or LT for those.

The computation at 21 seconds is `324 + (484 - 324) × (21 - 18) / (22 - 18) = 444`.

`MAX GAP` is a limit on **the whole time difference between the two measurements on either side**.
It is not a radius measured outward from the reference time, so although the 21-second reference is
3 and 1 seconds from them, what is checked is the 4 seconds between the two measurements. A gap
equal to the boundary is allowed (example 2).

When a measurement exists at exactly the same time, that value is used and no second measurement is
needed. With no exact match, if a measurement on one side is missing or the gap is too large, the
result is NULL. It never extrapolates by extending an end value.

```text
09:59:59        10:00:00        10:00:01
   ●───────────────┼───────────────●
  V=10            V=?            V=14
   └────────────── 2 s ────────────┘
```

The reference time 10:00:00 is halfway between the observations. With `MAX GAP 2s`, the result is
`10 + (14 - 10) × 1/2 = 12`. With `MAX GAP 1s`, the result is NULL because the observations are two
seconds apart even though each is only one second from the reference time.

[TAG lab](#tag-interpolation) · [Execution plan](#endpoint-range) · [Time filters](#prefilter)

## Types and Input Scope

It interpolates numeric scalars and numeric ARRAYs of equal length. Integer, FLOAT, and DOUBLE
results are promoted to DOUBLE, and a numeric ARRAY to a DOUBLE ARRAY. DECIMAL keeps its integer
digits while its interpolation precision is widened. Strings are not interpolated. A NULL endpoint
makes that value impossible to interpolate.

The outputs you can reference directly from the right-hand side are limited to those listed in
`COLUMNS` (example 8).
That is because columns that are not interpolated are never brought along implicitly.
When filtering the right input by time, [retain observations on both sides](#prefilter) of the
reference interval.

The full definition of the writing order and argument restrictions is in
[the full BNF of time-series JOIN, TIMESTAMP, and TIE](../../../reference/sql/syntax/time-series-join-syntax/).

Check [the common setup and cleanup](../../#exercise-setup) first. Examples 1–8 use setup.sql.

The ARRAYs at the two endpoints must have the same actual element count. Even with the same declared
bound, differing actual lengths return an interpolation error. Arrays of equal length are
interpolated element by element, and the positions of NULL elements are preserved.

## Choosing an Example

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [Interpolating source observations on the common data](#example-1) | Working |
| 2 | [A gap equal to MAX GAP is allowed](#example-2) | Working |
| 3 | [Interpolation beyond the maximum gap is NULL](#example-3) | Working |
| 4 | [An exact match returns without the other endpoint](#example-4) | Working |
| 5 | [Element-wise interpolation of ARRAY and DECIMAL](#example-5) | Working |
| 6 | [The left side is kept even with an empty right-hand input](#example-6) | Working |
| 7 | [A MAX GAP of 0 is rejected](#example-7) | Error check |
| 8 | [Selecting right-hand state outside COLUMNS is rejected](#example-8) | Error check |

## 1. Interpolating Source Observations on the Common Data {#example-1}

The 10- and 30-second events have measurements at the same times and use those values, 100 and
900, as they are.
21 seconds computes 444 between 18 seconds (324) and 22 seconds (484),
41 seconds computes 1684 between 38 seconds (1444) and 42 seconds (1764),
and 46 seconds computes 2120 between 44 seconds (1936) and 48 seconds (2304).
The 60-second event has no measurement on the right and is NULL. It never extrapolates by extending
an end value.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/interpolate/01.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/interpolate/01.json)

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

The gaps of the three pairs used for interpolation are 18 to 22, 38 to 42, and 44 to 48 seconds,
all exactly 4 seconds.
`MAX GAP 4s` includes the boundary, so the result matches example 1.
Use this example as the reference when checking whether a boundary value is inclusive.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/interpolate/02.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/interpolate/02.json)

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

Reducing it to `MAX GAP 3s` puts all three 4-second pairs beyond the limit, making 21, 41, and 46
seconds NULL.
The 10 and 30 seconds, by contrast, have measurements at the same times, need no second
measurement, and survive unchanged.
To avoid forcing interpolation across sparsely measured spans, set `MAX GAP` to match the actual
collection period.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/interpolate/03.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/interpolate/03.json)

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

Even reducing `MAX GAP` to 1 nanosecond, the 10-second event still receives 100.
That is because a measurement at the same time needs no interpolation, so no second measurement is
sought.
`MAX GAP` is a limit that applies only when interpolation is actually needed.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/interpolate/04.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/interpolate/04.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e INTERPOLATE JOIN TS13_MOTOR m ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 1ns WHERE e.ID=1;
```

The result is **1 rows**.

| ID | VALUE |
| --- | --- |
| 1 | 100 |


## 5. Element-Wise Interpolation of ARRAY and DECIMAL {#example-5}

It interpolates not only numeric scalars but numeric ARRAYs and DECIMALs too.
ID 1 is midway between 0 and 2 seconds, so V is 22, between 20 and 24,
the ARRAY is `[1.0, 11.0]`, interpolating `[0,10]` and `[2,12]` element by element,
and the DECIMAL is 22.5, between 20.50 and 24.50.
ID 2 sits at the 3-second point between 2 and 5 seconds, so its V is 26.

ID 3 is at 9 seconds, past the last measurement at 5 seconds, so it has no right endpoint, and
ID 4 has K of 2 with no matching right-hand input, so both are NULL.
Integers and ARRAYs are promoted into the DOUBLE family, and DECIMAL keeps its integer digits while
its precision is widened.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/interpolate/05.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/interpolate/05.json)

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

The right-hand input is filtered with `ID<0` so that not one row remains.
The left-hand events are still kept, with only their values NULL.
When there is no evidence to interpolate from, nothing is quietly substituted with 0 or the
preceding value.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/interpolate/06.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/interpolate/06.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e INTERPOLATE JOIN (SELECT NAME,TIME,ID,VALUE FROM TS13_MOTOR WHERE ID<0) m TIMESTAMP(TIME) ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 4s WHERE e.ID=2;
```

The result is **1 rows**.

| ID | VALUE |
| --- | --- |
| 2 | NULL |


## 7. A MAX GAP of 0 Is Rejected {#example-7}

`MAX GAP` must be greater than 0. A 0 means there is no span in which interpolation is allowed and
is rejected.
Use a positive fixed duration such as `5m`, or give a positive integer nanosecond expression in
parentheses.

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/interpolate/07.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/interpolate/07.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e INTERPOLATE JOIN TS13_MOTOR m ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 0s;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2379 - INTERPOLATE JOIN MAX GAP requires a positive fixed duration, such as 5m, or a positive integer nanosecond expression in parentheses.
```


## 8. Selecting Right-Hand State outside COLUMNS Is Rejected {#example-8}

It is rejected because `COLUMNS(m.VALUE)` lists only VALUE while the SELECT also queries `m.ID`.
That is because an interpolated value has no source row it can point to and say "it came from this
row".
It is computed between two measurements, so no single ID can be attached to it.
When you need a column that cannot be interpolated, such as a status code, query it separately with
[ASOF](../asof/) or [LT](../lt/).

[Download SQL](/assets/dbms-9.0/time-series-sql/joins/interpolate/08.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/joins/interpolate/08.json)

```sql
SELECT e.ID,m.ID,m.VALUE FROM TS13_EVENT e INTERPOLATE JOIN TS13_MOTOR m ON e.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 4s;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2378 - Column (m.ID) is unavailable after INTERPOLATE JOIN. Use an output column from COLUMNS or a supported join key.
```

## Interpolate one sensor in a TAG table {#tag-interpolation}

[TAG interpolation lab](/assets/dbms-9.0/time-series-sql/tag-interpolate/samples.zip) ·
[01-setup.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/01-setup.sql) ·
[02-basic.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/02-basic.sql)

Find the reading of sensor A at two times in Machbase 9.0 Standard Edition. This lab is independent
of examples 1–8. In a fresh lab database run either `01-setup.sql` or the setup SQL below once.
Choose different names if the tables already exist.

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

`DOC_GAP_CLOCK` contains only reference times. `'A' AS ka` supplies the same sensor name for each
row, and `ON c.ka = s.name` matches observations for tag A.

```sql
SELECT c.ts, s.v
FROM (SELECT ts, 'A' AS ka FROM DOC_GAP_CLOCK) c TIMESTAMP(ts)
INTERPOLATE JOIN DOC_GAP_SENSOR s TIMESTAMP(ts)
ON c.ka = s.name
COLUMNS(s.v) MAX GAP 2s TIE LAST BY s.seq
ORDER BY c.ts;
```

`TIMESTAMP(ts)` sets the time axis for each input. `COLUMNS(s.v)` selects the value to interpolate.
For duplicate observations at the same time, `TIE LAST BY s.seq` selects the highest sequence
number.

| Reference time | Observed values | MAX GAP 2s | MAX GAP 1s |
|---|---|---:|---:|
| 10:00:00 | 10, 14 | 12 | NULL |
| 10:05:00 | 20, 26 | 23 | NULL |

`02-basic.sql` runs both limits in turn. Both reference rows remain when you reduce the limit to one
second.

### Check time index probes {#endpoint-range}

When keys of matching types are joined by equality on the right TAG name and the time index can use
both bounds, Machbase can probe both sides of the reference time. A string literal projected
directly on the left qualifies. Check the plan for keys computed by functions or expressions.

1. Use the observed value at the exact time if available.
2. Otherwise, initially search up to MAX GAP in each direction.
3. Check the actual gap between the observations to decide whether to interpolate.

If one side has no candidate, the engine may extend the search on that side to check for ties and
identify the nearest source observation. Row counts vary with observation density and duplicates.

[03-explain.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/03-explain.sql)

Prefix the SELECT above with `EXPLAIN FULL`. Look for `TIME JOIN INDEX ENDPOINT RANGE` or
`TIME JOIN INDEX ENDPOINT RANGE REPLAY`. The following excerpt is from this example with
`MAX GAP 2s`.

```text
PROBES=6 RHS_ROWS=4
```

Two reference times each require an exact, past and future probe, for six probes in total. Four
right-hand rows were read. See
[plans for large TAG histories](../../../performance-tuning/performance-query-tuning/#tag-interpolate-plan).

### Limit the time range of the right input {#prefilter}

First check the plan without an additional time filter. For a manual filter, include both ends from
the earliest reference time minus MAX GAP through the latest reference time plus MAX GAP.

| Reference time | Observation to keep | Boundary with `MAX GAP 2s` |
|---|---|---|
| 10:00:00 | 09:59:59 | 09:59:58 |
| 10:05:00 | 10:05:01 | 10:05:02 |

In this example the following `BETWEEN` on the right TAG base time limits interpolation candidates.
Keeping both observations gives 12 and 23.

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

This range preserves 12 and 23. Limiting the input to 10:00:00 through 10:05:00 removes the
preceding observation for the first row and the following one for the last row. Both values become
NULL.

A manual filter removes candidates. Retain more distant observations if you need to detect ties
there or inspect [provenance](../../provenance/#gap-sources).

| Filter in this lab | Plan | 10:00:00 | 10:05:00 |
|---|---|---:|---:|
| Automatic probes | `TIME JOIN INDEX ENDPOINT RANGE REPLAY` | 12 | 23 |
| `WHERE s.ts BETWEEN …` | `TIME JOIN INDEX ENDPOINT RANGE REPLAY` | 12 | 23 |
| Right input subquery | `TIME JOIN` | 12 | 23 |

Both filters include 09:59:58 through 10:05:02. Other right-side columns and other joins can behave
differently. To filter the interpolated results, put the interpolation in a subquery and filter in
an outer SELECT.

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

At equal distances [NEAREST](../nearest/#example-6) prefers the earlier time. `TIE` resolves
multiple observations at the same time.

[05-nearest.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/05-nearest.sql) ·
[06-boundaries.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/06-boundaries.sql) ·
[07-tie.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/07-tie.sql)

In `06-boundaries.sql` the first row matches exactly and returns 10. The other rows return NULL
because a side is missing, the gap is too wide, the key is NULL or one value is NULL.

In

A `SUMMARIZED` column rejects NULL. The script therefore uses a separate LOG table, `DOC_GAP_NULL`,
on the right to demonstrate a NULL observation value. The interpolated value is NULL.

`07-tie.sql`, readings 10 and 12 at the same time for tag C have sequence numbers 7 and 8.
Interpolating with the later value 14 gives 12 with `TIE FIRST BY s.seq` and 13 with
`TIE LAST BY s.seq`.

[08-performance.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/08-performance.sql) ·
[09-cleanup.sql](/assets/dbms-9.0/time-series-sql/tag-interpolate/09-cleanup.sql)

`08-performance.sql` is an independent 20,000-row exercise. Finish the main lab with
`09-cleanup.sql` to drop its two tables.
