---
type: dbms-v2
title: LTTB · Keep bends in a waveform
weight: 10
toc: true
original: /dbms/time-series-sql/subsample/lttb/
description: Approximate a line chart with fewer original points. Change the target count and check which peaks and valleys survive.
---

{{< dbms_since "v9.0.0" >}}

{{< v2-lab "samples" "Points selected by LTTB from eight rows" "lttb" >}}

The dotted line shows the input and the solid line connects the selected readings. The SQL below uses `TS13_SUB` from the [shared exercise files](/dbms-v2/query/#exercise-setup).

LTTB keeps original rows that make bends in the chart visible. Its name stands for Largest Triangle Three Buckets. It compares areas of triangles constructed from three buckets.

On the chart, lower the target count from 4 to 3.

| Target row count | Selected IDs | Maximum of 7 | Minimum of −1 |
|---:|---|---|---|
| 4 | 0, 3, 4, 7 | Included | Included |
| 3 | 0, 3, 7 | Included | Excluded |

The first and last valid readings form the endpoints. A smaller target leaves less room for intermediate points. To check whether vibration crossed a lower limit, inspect the raw data or compare the interval extremes from [MINMAX](/dbms-v2/query/subsample/minmax/). [M4](/dbms-v2/query/subsample/m4/) considers both endpoints and extremes.

## How It Works {#how-it-works}

`lttb(value, target[, gap])`

1. If the number of valid observations `N` is at most `target`, return them all. Otherwise keep the first and last points. For `target=2`, stop here.
2. If the number of interior points, `N - 2`, exceeds `8 × (target - 2)`, reduce the candidates with MinMax first. Otherwise, use all interior points.
3. Divide the interior candidates into `target - 2` buckets. In each bucket, choose the point that forms the largest triangle with the previously selected point and the average point of the next bucket.

### MinMax candidate selection {#preselection}

Preselection splits the interior points in order into `2 × (target - 2)` buckets. Keep the minimum and maximum rows in their original order, counting a coincident row once. With `gap`, apply the rule to each segment using its assigned target.

This independent example uses 12 rows in `DOC_LTTB`, separate from the chart above. Check that the name is available. Stop if creation or insertion fails. For the shared eight-row dataset, start at [Target of four rows](#example-1).

```sql
CREATE LOG TABLE DOC_LTTB (id INTEGER, tm DATETIME, v DOUBLE);
INSERT INTO DOC_LTTB VALUES (0, FROM_TIMESTAMP(0), 44);
INSERT INTO DOC_LTTB VALUES (1, FROM_TIMESTAMP(1000000000), 43);
INSERT INTO DOC_LTTB VALUES (2, FROM_TIMESTAMP(2000000000), 15);
INSERT INTO DOC_LTTB VALUES (3, FROM_TIMESTAMP(3000000000), 31);
INSERT INTO DOC_LTTB VALUES (4, FROM_TIMESTAMP(4000000000), 4);
INSERT INTO DOC_LTTB VALUES (5, FROM_TIMESTAMP(5000000000), 40);
INSERT INTO DOC_LTTB VALUES (6, FROM_TIMESTAMP(6000000000), 13);
INSERT INTO DOC_LTTB VALUES (7, FROM_TIMESTAMP(7000000000), 17);
INSERT INTO DOC_LTTB VALUES (8, FROM_TIMESTAMP(8000000000), 48);
INSERT INTO DOC_LTTB VALUES (9, FROM_TIMESTAMP(9000000000), 27);
INSERT INTO DOC_LTTB VALUES (10, FROM_TIMESTAMP(10000000000), 43);
INSERT INTO DOC_LTTB VALUES (11, FROM_TIMESTAMP(11000000000), 9);
SELECT id, tm, v FROM DOC_LTTB TIMESTAMP(tm) SUBSAMPLE LTTB(v, 3) ORDER BY tm;
```

With `N=12` and `target=3`, the 10 intermediate points exceed the threshold of 8. The two buckets give the following candidates.

| ID | Minimum ID (value) | Maximum ID (value) |
|---|---|---|
| 1–5 | 4 (4) | 1 (43) |
| 6–10 | 6 (13) | 8 (48) |

ID 10 forms the largest triangle in the full input, but it drops out during preselection. Of the remaining candidates 1, 4, 6, and 8, ID 8 has the largest area, so the result is **0, 8, 11**. After checking it, drop only the table created for this example.

```sql
DROP TABLE DOC_LTTB;
```

## gap: Splitting at Breaks {#gap-splitting-at-breaks}

Drawing a line across a collection outage can make missing data look real. The optional `gap` argument splits a series when the time between adjacent valid readings exceeds the limit. Use the same gap test when plotting to avoid joining long gaps with a solid line. Each segment keeps both endpoints, so the result can exceed `target` rows (example 7).

Write it as a string of a positive integer followed by one of the single-letter units `s`, `m`, `h`, or `d`, such as `'2s'`. `ms`, `us`, and `ns` cannot be used, so the unit range differs from that of SAMPLE BY (example 8).

## Arguments and Restrictions {#arguments-and-restrictions}

| Item | Content |
|---|---|
| `value` | The numeric expression whose magnitude is compared. A DECIMAL argument is not supported. |
| `target` | An integer from 2 to 2147483647. |
| `gap` | Optional. A string of a positive integer plus `s`/`m`/`h`/`d`. |
| Excluded | NULL times and NULL, NaN, and Inf values are excluded from the candidates. |
| Preserved | The DECIMAL, ARRAY, and string payload columns of a selected row are preserved as they are. |

[UNIFORM](/dbms-v2/query/subsample/uniform/) and [CADENCE](/dbms-v2/query/subsample/cadence/), which do not use the magnitude of the value, count rows regardless of value and therefore include NULL and NaN in the count. The full definition of the writing order and argument restrictions is in [the full BNF of the SUBSAMPLE clause and the window form](/dbms-v2/sql/syntax/subsample-syntax/).

When using the clause form, the designated time column must be included directly in the SELECT list (example 5). TIME_NS in the SQL below is a column added to check the source time, unaffected by the display time zone.

![The source signal compared with the points LTTB selects](/assets/dbms-9.0/time-series-sql/plots/lttb.svg)

The grey line is the source and the coloured points are the selected observations.

Review the [shared setup and cleanup steps](/dbms-v2/query/#exercise-setup). Run `setup.sql` before trying the SQL below.

## Choose an example {#choose-an-example}

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [target=4 on the common data](#example-1) | Success |
| 2 | [Keep only the two endpoints](#example-2) | Success |
| 3 | [A target larger than the input](#example-3) | Success |
| 4 | [An invalid algorithm argument](#example-4) | Expected error |
| 5 | [The clause form without emitting the selected time](#example-5) | Expected error |
| 6 | [Changing the target count and the selected positions](#example-6) | Success |
| 7 | [Splitting the source range at an interval boundary](#example-7) | Success |
| 8 | [A millisecond string is not allowed for gap](#example-8) | Expected error |

## 1. target=4 on the Common Data {#example-1}

In addition to the ends ID 0 and ID 7, the highest point ID 3 (V=7) and the lowest ID 4 (V=-1) are selected. On this data the result matches [M4 example 1](/dbms-v2/query/subsample/m4/#example-1), but the way they were chosen differs. M4 took the first, last, minimum, and maximum of the range by rule, while LTTB searched for the point with the largest triangle area. On data that changes more gently the two results diverge.

[Download SQL](/assets/dbms-9.0/time-series-sql/subsample/lttb/01.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/subsample/lttb/01.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE lttb(V,4) ORDER BY TIME;
```

The result is **4 rows**.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 3 | 2027-01-01 00:00:03 | 7 | 1798729203000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |


## 2. Keep only the two endpoints {#example-2}

A `target` of 2 leaves 0 intermediate ranges (`2 - 2`), so only the two ends remain. It is the smallest value LTTB accepts, and all curvature information is lost at that point.

[Download SQL](/assets/dbms-9.0/time-series-sql/subsample/lttb/02.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/subsample/lttb/02.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE lttb(V,2) ORDER BY TIME;
```

The result is **2 rows**.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |


## 3. A target Larger than the Input {#example-3}

A `target` of 12 is larger than the 8 input rows, so there is nothing to thin and all 8 rows come out as they are. To reduce the row count, `target` must be set below the actual data volume.

[Download SQL](/assets/dbms-9.0/time-series-sql/subsample/lttb/03.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/subsample/lttb/03.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE lttb(V,12) ORDER BY TIME;
```

The result is **8 rows**.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 1 | 2027-01-01 00:00:01 | 4 | 1798729201000000000 |
| 2 | 2027-01-01 00:00:02 | 2 | 1798729202000000000 |
| 3 | 2027-01-01 00:00:03 | 7 | 1798729203000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |
| 5 | 2027-01-01 00:00:05 | 5 | 1798729205000000000 |
| 6 | 2027-01-01 00:00:06 | 1 | 1798729206000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |


## 4. An Invalid Algorithm Argument {#example-4}

`target` must be 2 or more. 1 is rejected because it cannot hold the two end rows. The per-algorithm lower bounds are a `target` of 2 for LTTB, MINMAX, M4, and UNIFORM, while CADENCE's `stride` is 1, and SDT's tolerance is a finite value of 0 or more.

[Download SQL](/assets/dbms-9.0/time-series-sql/subsample/lttb/04.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/subsample/lttb/04.json)

```sql
SELECT ID,TIME,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE lttb(V,1);
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_SUBSAMPLE_TARGET).
```


## 5. The Clause Form without Emitting the Selected Time {#example-5}

It is rejected because the time column designated with `TIMESTAMP()` is absent from the SELECT list. That is because the result would not show which times were selected. Include `TIME` in the SELECT as in example 1.

[Download SQL](/assets/dbms-9.0/time-series-sql/subsample/lttb/05.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/subsample/lttb/05.json)

```sql
SELECT ID,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE lttb(V,4);
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```


## 6. Changing the Target Count and the Selected Positions {#example-6}

Reducing `target` to 3 leaves only 1 intermediate range (`3 - 2`), so only one point can be picked. The highest point ID 3 (V=7) is selected, and the lowest ID 4 (V=-1), which also survived in example 1, drops out. Observe which feature disappears first as you reduce `target`.

[Download SQL](/assets/dbms-9.0/time-series-sql/subsample/lttb/06.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/subsample/lttb/06.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE lttb(V,3) ORDER BY TIME;
```

The result is **3 rows**.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 3 | 2027-01-01 00:00:03 | 7 | 1798729203000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |


## 7. Splitting the Source Range at an Interval Boundary {#example-7}

`gap` is set to 1 second on an input where the same values are re-spaced at 2-second intervals. Every neighbouring observation is 2 seconds apart, so **every point becomes a break boundary**. Both ends of each range are preserved, so the result exceeds the `target` of 4 and all 8 rows remain. Setting `gap` below the actual collection period prevents any thinning at all, as here, so specify a value comfortably larger than the normal collection period.

[Download SQL](/assets/dbms-9.0/time-series-sql/subsample/lttb/07.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/subsample/lttb/07.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM (SELECT ID,FROM_TIMESTAMP(1798729200000000000+ID*2000000000) AS TIME,V FROM TS13_SUB) S TIMESTAMP(TIME) SUBSAMPLE lttb(V,4,'1s') ORDER BY TIME;
```

The result is **8 rows**.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 1 | 2027-01-01 00:00:02 | 4 | 1798729202000000000 |
| 2 | 2027-01-01 00:00:04 | 2 | 1798729204000000000 |
| 3 | 2027-01-01 00:00:06 | 7 | 1798729206000000000 |
| 4 | 2027-01-01 00:00:08 | -1 | 1798729208000000000 |
| 5 | 2027-01-01 00:00:10 | 5 | 1798729210000000000 |
| 6 | 2027-01-01 00:00:12 | 1 | 1798729212000000000 |
| 7 | 2027-01-01 00:00:14 | 3 | 1798729214000000000 |


## 8. A Millisecond String Is Not Allowed for gap {#example-8}

Only `s`, `m`, `h`, and `d` can be used in `gap`, so `500ms` is rejected. The unit range differs from that of SAMPLE BY, which accepts even `1ms` and `1ns`, so do not assume the units of the two features are the same.

[Download SQL](/assets/dbms-9.0/time-series-sql/subsample/lttb/08.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/subsample/lttb/08.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE lttb(V,4,'500ms') ORDER BY TIME;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_SUBSAMPLE_TARGET).
```
