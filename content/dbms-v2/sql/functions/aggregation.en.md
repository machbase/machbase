---
type: dbms-v2
title: Choose an aggregate function
weight: 10
toc: true
original: /dbms/reference/sql/functions/aggregation/
description: Choose between a single summary value and a result drawn from another column of a particular row.
---

In the [sample readings](/dbms-v2/sql/functions/sample-data/), `MAX(v)` returns 50 and `ARG_MAX(id,v)` returns 4. Four of the five rows contain a value.

[Count](/dbms-v2/sql/functions/count/) · [Median](/dbms-v2/sql/functions/median/) · [Most frequent values](/dbms-v2/sql/functions/top-k/) · [Standard deviation](/dbms-v2/sql/functions/stddev/)

{{< dbms_since >}}

Aggregate functions combine values from multiple rows into one result. With `GROUP BY`, they return
results per group. NULL handling depends on the function. FIRST/LAST preserve a selected NULL return value.

[Set up statistics examples from SUM to run counts](/assets/dbms-v2/en/functions/stats.sql) · [Contents and cleanup](/dbms-v2/sql/functions/sample-data/#stats)

Prepare both data sets once. For `FIRST`, the composite sort key example uses `V2F_RAW_TAB` from `sensors.sql` and the single sort key example uses `V2F_FIRSTLAST_TABLE` from `stats.sql`. Set up the `TS13_` tables separately in the [time-series tutorial](/dbms-v2/query/#exercise-setup). The `COUNT` example creates its own table.

[Set up equipment and event samples](/assets/dbms-v2/en/functions/sensors.sql) · [Contents and cleanup](/dbms-v2/sql/functions/sample-data/#sensors)

## Quick reference {#quick-reference}

| Function | Syntax | Description |
|------|------|------|
| COUNT | `COUNT(*) / COUNT(col)` | All rows or non-NULL rows |
| SUM | `SUM(col)` | Sum |
| KSUM | `KSUM(col)` | Kahan compensated sum, returned as DOUBLE |
| NSUM | `NSUM(col)` | Neumaier compensated sum, returned as DOUBLE |
| FIRST_NOT_NULL | `FIRST_NOT_NULL(value)` | The first non-NULL value in input order |
| LAST_NOT_NULL | `LAST_NOT_NULL(value)` | The last non-NULL value in input order |
| ARG_MIN | `ARG_MIN(value,key)` | The value of the row with the minimum valid key |
| ARG_MAX | `ARG_MAX(value,key)` | The value of the row with the maximum valid key |
| AVG | `AVG(col)` | Average |
| MIN | `MIN(col)` | Minimum |
| MAX | `MAX(col)` | Maximum |
| STDDEV | `STDDEV(col)` | Sample standard deviation |
| STDDEV_POP | `STDDEV_POP(col)` | Population standard deviation |
| VARIANCE | `VARIANCE(col)` | Sample variance |
| VAR_POP | `VAR_POP(col)` | Population variance |
| FIRST | `FIRST(sort_expr, return_expr)` / `FIRST((key1, key2, ...), return_expr)` | Value from the first row by the sort expression |
| LAST | `LAST(sort_expr, return_expr)` / `LAST((key1, key2, ...), return_expr)` | Value from the last row by the sort expression |
| SUMSQ | `SUMSQ(col)` | Sum of squares |
| MEDIAN | `MEDIAN(col)` | Median |
| MODE | `MODE(col)` | Most frequent value |
| AREA | `AREA(y, x)` | Area under the curve (trapezoidal integration) |
| SLOPE | `SLOPE(y, x)` | Linear regression slope |
| GROUP_CONCAT | `GROUP_CONCAT(col ...)` | Concatenate values within a group |
| TS_CHANGE_COUNT | `TS_CHANGE_COUNT(col)` | Number of runs of identical values, including the first run |
| TOP_K | `TOP_K(col, k)` | k most frequent values |
| PERCENTILE_CONT | `PERCENTILE_CONT(col, ratio)` | Continuous percentile |
| PERCENTILE_DISC | `PERCENTILE_DISC(col, ratio)` | Discrete percentile |
| APPROX_PERCENTILE | `APPROX_PERCENTILE(col, ratio)` | Approximate percentile |
| CUME_DIST | `CUME_DIST(value, threshold)` | Cumulative distribution ratio |

When keys tie, ARG_MIN and ARG_MAX keep the first row received. They return NULL if the value in that row is NULL. FIRST_NOT_NULL and LAST_NOT_NULL need explicitly ordered input. KSUM and NSUM accumulate values as DOUBLE, so use a DECIMAL sum when exact decimal arithmetic is required. Both functions skip NULLs and nonfinite values. They return NULL if no valid inputs remain or the result is nonfinite. See [selection aggregates and compensated sums](/dbms-v2/query/aggregates/) for the full data set and a comparison of results.

---

## FIRST_NOT_NULL {#first_not_null}

{{< dbms_since "v9.0.0" >}}

```bnf
<first_not_null_call> ::= "FIRST_NOT_NULL" "(" <value> ")"
```

Returns the first non-NULL value in input order. It does not sort the input by time automatically.

It preserves the value's type, keeping DECIMAL precision and scale and an ARRAY payload too.
An empty input gives NULL. When every value is NULL the result is NULL. A NaN or Inf value of
FLOAT/DOUBLE is distinguished from SQL NULL.

Use it in ordinary GROUP and SAMPLE aggregates and in the supported ROWS frames.
See [the ROWS syntax](/dbms-v2/sql/syntax/window-function-over-syntax/#rows-bnf) and
[the real-data, NULL, tie, and type examples](/dbms-v2/query/aggregates/).

Run the example after [the common exercise setup](/dbms-v2/query/#exercise-setup).

```sql
SELECT FIRST_NOT_NULL(V) AS RESULT
FROM (SELECT * FROM TS13_AGG ORDER BY ID) S;
```

RESULT is 20.

## LAST_NOT_NULL {#last_not_null}

{{< dbms_since "v9.0.0" >}}

```bnf
<last_not_null_call> ::= "LAST_NOT_NULL" "(" <value> ")"
```

Returns the last non-NULL value in input order. Establish a deterministic input order with a sorted
derived query.

It preserves the value's type, keeping DECIMAL precision and scale and an ARRAY payload too.
An empty input gives NULL. When every value is NULL the result is NULL. A NaN or Inf value of
FLOAT/DOUBLE is distinguished from SQL NULL.

Use it in ordinary GROUP and SAMPLE aggregates and in the supported ROWS frames.
See [the ROWS syntax](/dbms-v2/sql/syntax/window-function-over-syntax/#rows-bnf) and
[the real-data, NULL, tie, and type examples](/dbms-v2/query/aggregates/).

Run the example after [the common exercise setup](/dbms-v2/query/#exercise-setup).

```sql
SELECT LAST_NOT_NULL(V) AS RESULT
FROM (SELECT * FROM TS13_AGG ORDER BY ID) S;
```

RESULT is 40.

## ARG_MIN {#arg_min}

{{< dbms_since "v9.0.0" >}}

```bnf
<arg_min_call> ::= "ARG_MIN" "(" <value> "," <key> ")"
```

Returns the value of the row with the smallest key that is neither NULL nor NaN. On an equal key it
keeps the row that came first in the input.

It preserves the value's type, keeping DECIMAL precision and scale and an ARRAY payload too.
An empty input gives NULL. When the selected row's value is NULL, that NULL is returned as is. The
key may be an integer, a floating-point value, DECIMAL, DATETIME, VARCHAR, or IPv4/IPv6. A BOOL,
TEXT, BINARY, JSON, VECTOR, or ARRAY key is an error.

Use it in ordinary GROUP and SAMPLE aggregates and in the supported ROWS frames.
See [the ROWS syntax](/dbms-v2/sql/syntax/window-function-over-syntax/#rows-bnf) and
[the real-data, NULL, tie, and type examples](/dbms-v2/query/aggregates/).

Run the example after [the common exercise setup](/dbms-v2/query/#exercise-setup).

```sql
SELECT ARG_MIN(V,Q) AS RESULT
FROM (SELECT * FROM TS13_AGG ORDER BY ID) S;
```

RESULT is 20.

## ARG_MAX {#arg_max}

{{< dbms_since "v9.0.0" >}}

```bnf
<arg_max_call> ::= "ARG_MAX" "(" <value> "," <key> ")"
```

Returns the value of the row with the largest key that is neither NULL nor NaN. On an equal key it
keeps the row that came first in the input.

It preserves the value's type, keeping DECIMAL precision and scale and an ARRAY payload too.
An empty input gives NULL. When the selected row's value is NULL, that NULL is returned as is. The
key may be an integer, a floating-point value, DECIMAL, DATETIME, VARCHAR, or IPv4/IPv6. A BOOL,
TEXT, BINARY, JSON, VECTOR, or ARRAY key is an error.

Use it in ordinary GROUP and SAMPLE aggregates and in the supported ROWS frames.
See [the ROWS syntax](/dbms-v2/sql/syntax/window-function-over-syntax/#rows-bnf) and
[the real-data, NULL, tie, and type examples](/dbms-v2/query/aggregates/).

Run the example after [the common exercise setup](/dbms-v2/query/#exercise-setup).

```sql
SELECT ARG_MAX(V,Q) AS RESULT
FROM (SELECT * FROM TS13_AGG ORDER BY ID) S;
```

RESULT is NULL.

## KSUM {#ksum}

{{< dbms_since "v9.0.0" >}}

```bnf
<ksum_call> ::= "KSUM" "(" <value> ")"
```

Corrects floating-point accumulation error with the Kahan algorithm.

The input numbers are converted to DOUBLE and the result is a DOUBLE as well. NULL and non-finite
input is excluded.
When there is no valid input, or the accumulation and final result are non-finite, the answer is
NULL. Integers and DECIMALs are subject to the precision limits of the DOUBLE conversion too, so an
exact sum is not guaranteed on every input.

Use it in ordinary GROUP and SAMPLE aggregates and in the supported ROWS frames.
See [the ROWS syntax](/dbms-v2/sql/syntax/window-function-over-syntax/#rows-bnf) and
[the real-data, NULL, tie, and type examples](/dbms-v2/query/aggregates/).

Run the example after [the common exercise setup](/dbms-v2/query/#exercise-setup).

```sql
SELECT KSUM(V) AS RESULT
FROM (SELECT * FROM TS13_SUM ORDER BY ID) S;
```

RESULT is 0.

## NSUM {#nsum}

{{< dbms_since "v9.0.0" >}}

```bnf
<nsum_call> ::= "NSUM" "(" <value> ")"
```

Corrects the accumulation error of values of differing magnitude with the Neumaier algorithm.

The input numbers are converted to DOUBLE and the result is a DOUBLE as well. NULL and non-finite
input is excluded.
When there is no valid input, or the accumulation and final result are non-finite, the answer is
NULL. Integers and DECIMALs are subject to the precision limits of the DOUBLE conversion too, so an
exact sum is not guaranteed on every input.

Use it in ordinary GROUP and SAMPLE aggregates and in the supported ROWS frames.
See [the ROWS syntax](/dbms-v2/sql/syntax/window-function-over-syntax/#rows-bnf) and
[the real-data, NULL, tie, and type examples](/dbms-v2/query/aggregates/).

Run the example after [the common exercise setup](/dbms-v2/query/#exercise-setup).

```sql
SELECT NSUM(V) AS RESULT
FROM (SELECT * FROM TS13_SUM ORDER BY ID) S;
```

RESULT is 1.

## COUNT {#count}

Counts records. `COUNT(*)` returns all rows, including NULLs. `COUNT(col)` returns the count of
non-NULL rows.

```sql
COUNT(*)
COUNT(column_name)
```

```sql
Mach> CREATE LOG TABLE v2f_count_three (id1 INTEGER, id2 INTEGER);
Mach> INSERT INTO v2f_count_three VALUES(1, 1);
Mach> INSERT INTO v2f_count_three VALUES(2, 2);
Mach> INSERT INTO v2f_count_three VALUES(null, 4);

Mach> SELECT COUNT(*) FROM v2f_count_three;
COUNT(*)
---------
3

Mach> SELECT COUNT(id1) FROM v2f_count_three;
COUNT(id1)
-----------
2
```

The `v2f_count_three` example inserts three rows. The [full COUNT example](/dbms-v2/sql/functions/count/) uses seven. After checking the three rows, drop only the table you created for this exercise.

```sql
DROP TABLE v2f_count_three;
```

Use `COUNT(*) OVER ()` to show the total on every row. Use `COUNT(*) OVER (PARTITION BY sensor)` to
count rows per sensor and `COUNT(v) OVER (PARTITION BY sensor)` to count non-NULL readings.
[Total counts and running sums](/dbms-v2/sql/syntax/window-function-over-syntax/#sensor-counts)

---

## SUM {#sum}

Returns the sum of a numeric column.

Machbase 9.0 Standard Edition supports window results in SELECT expressions. Use a window sum
directly in expressions. To aggregate window results with an ordinary SUM, use an outer SELECT.
[Use window functions in SELECT expressions](/dbms-v2/sql/syntax/window-function-over-syntax/#window-combine)

```sql
SUM(column_name)
```

```sql
Mach> SELECT c1, SUM(c2) FROM V2F_SUM_TABLE GROUP BY c1;
c1          SUM(c2)
--------------------
1           6
2           6
3           4
```

Use `SUM(v) OVER (PARTITION BY sensor ORDER BY tick, id)` for a running sum that keeps each reading.
Specify a `ROWS` frame to sum only recent rows.
[Total counts and running sums](/dbms-v2/sql/syntax/window-function-over-syntax/#window-aggregate)

---

## AVG {#avg}

Returns the average of a numeric column.

Machbase 9.0 Standard Edition supports window results in SELECT expressions. Subtract a moving
average directly from a reading.
[Moving average deviation](/dbms-v2/query/rows/#window-deviation)

```sql
AVG(column_name)
```

```sql
Mach> SELECT id1, AVG(id2) FROM V2F_AVG_TABLE GROUP BY id1;
id1         AVG(id2)
---------------------
1           2
2           2
NULL        4
```

---

## MIN {#min}

Returns the minimum of the specified numeric column.

```sql
MIN(column_name)
```

```sql
Mach> SELECT MIN(c1) FROM V2F_MIN_TABLE;
MIN(c1)
--------
1
```

---

## MAX {#max}

Returns the maximum of the specified numeric column.

```sql
MAX(column_name)
```

```sql
Mach> SELECT MAX(c) FROM V2F_MAX_TABLE;
MAX(c)
-------
30
```

---

## STDDEV / STDDEV_POP {#stddev--stddev_pop}

Returns the sample standard deviation (STDDEV) or population standard deviation (STDDEV_POP) of a column.

```sql
STDDEV(column)
STDDEV_POP(column)
```

```sql
Mach> SELECT c2, STDDEV(c1) FROM V2F_STDDEV_TABLE GROUP BY c2;
c2          STDDEV(c1)
-----------------------
1           0.707107
2           0.707107

Mach> SELECT c2, STDDEV_POP(c1) FROM V2F_STDDEV_TABLE GROUP BY c2;
c2          STDDEV_POP(c1)
---------------------------
1           0.5
2           0.5
```

---

## VARIANCE / VAR_POP {#variance--var_pop}

Returns sample variance (VARIANCE) or population variance (VAR_POP).

```sql
VARIANCE(column_name)
VAR_POP(column_name)
```

```sql
Mach> SELECT VARIANCE(c1) FROM V2F_VAR_TABLE;
VARIANCE(c1)
--------------
0.333333

Mach> SELECT VAR_POP(c1) FROM V2F_VAR_TABLE;
VAR_POP(c1)
-------------
0.25
```

---

## FIRST / LAST {#first--last}

Returns `return_expr` from the first (FIRST) or last (LAST) row in each group ordered by
`sort_expr`. Useful for retrieving values at specific points in a time series.

```sql
FIRST(sort_expr, return_expr)
LAST(sort_expr, return_expr)
```

### Composite sort keys {#composite-sort-keys}

> {{< dbms_since "v8.5.13" >}} {{< dbms_since "v8.7.3" >}} Composite FIRST/LAST and ordered EXTENSION ROLLUP are supported from 8.5.13 in the 8.5 series and 8.7.3 in the 8.7 series. Check the edition limits below.

```text
FIRST((key1 [ASC | DESC], key2 [ASC | DESC], ...), return_expr)
LAST ((key1 [ASC | DESC], key2 [ASC | DESC], ...), return_expr)
```

Enclose two or more keys in parentheses as the first argument. The comparison proceeds left to right, moving to the next key on a tie. The default direction is ASC. FIRST evaluates the return expression on the first row in that order and LAST on the final row. You can specify more than three keys.

- Rows with a NULL first key are excluded. NULL secondary keys follow the type's ORDER BY comparison rules.
- A NULL return value in the selected row is returned unchanged.
- Equal values for every key do not identify a particular row. Deterministic selection requires a unique business key.
- Integer types, FLOAT/DOUBLE, DECIMAL, DATETIME, VARCHAR, IPV4/IPV6 sort keys are supported.
  BINARY keys and DISTINCT with composite keys are not supported.
- Ordinary SELECT keys are not restricted to BASETIME and may be comparable expressions such as `seq + 1`.
  Ordered EXTENSION definitions and ROLLUP queries use source columns only.
- An outer ORDER BY sorts output rows. It does not replace the function's selection criteria.
- Additional key reads, comparisons, copies, and state incur costs. Unchanged performance is not guaranteed.

event_id distinguishes rows with equal time and seq. The time direction can remain ASC while event_id uses DESC.

```sql
SELECT code,
       FIRST((time, seq, event_id), price) AS first_price,
       LAST((time ASC, seq ASC, event_id DESC), price) AS last_price
  FROM V2F_RAW_TAB
 GROUP BY code;
```

Different key directions in SELECT and ORDER BY select independent candidates. Use the output alias to sort by the displayed aggregate.

```sql
SELECT code, FIRST((time, seq, event_id), price) AS first_price
  FROM V2F_RAW_TAB
 GROUP BY code
 ORDER BY FIRST((time, seq, event_id DESC), price);
```

From 8.7.3, Standard supports an explicit public ROWID as a second or later key, such as
`FIRST((time, ROWID), price)`. It identifies the selected source row, not business or insertion
order. Cluster does not support public ROWID keys. See the
[ROWID example and restrictions](/dbms-v2/tables/rollup/extension-rollup/#standard-rowid-key).

[Complete data and ordered ROLLUP example](/dbms-v2/tables/rollup/extension-rollup/#composite-first-last).

### Single-key example {#single-key-example}

```sql
Mach> SELECT group_no, FIRST(id, name) FROM V2F_FIRSTLAST_TABLE GROUP BY group_no;
group_no    first(id, name)
----------------------------
0           John
1           Grey

Mach> SELECT group_no, LAST(id, name) FROM V2F_FIRSTLAST_TABLE GROUP BY group_no;
group_no    last(id, name)
---------------------------
0           Ryan
1           Kyle
```

---

## SUMSQ {#sumsq}

Returns the sum of squared numeric values.

```sql
SUMSQ(value)
```

```sql
Mach> SELECT c1, SUMSQ(c2) FROM V2F_SUMSQ_TABLE GROUP BY c1;
c1          SUMSQ(c2)
----------------------
1           14
2           41
```

---

## MEDIAN {#median}

Returns the exact median of a numeric expression.

```sql
MEDIAN(value)
```

```sql
SELECT MEDIAN(temp_c) FROM V2F_SENSOR_LOG;
```

---

## MODE {#mode}

Returns the most frequent numeric value. If multiple values tie, returns the smallest.

```sql
MODE(value)
```

```sql
SELECT MODE(alarm_code) FROM V2F_EVENT_LOG;
```

---

## AREA {#area}

Compute the area under a curve defined by numeric `(x, y)` points using the trapezoidal rule. The result is NULL with fewer than two valid points.

```sql
AREA(y, x)
```

```sql
SELECT AREA(power_kw, sample_sec) FROM V2F_POWER_LOG;
```

---

## SLOPE {#slope}

Calculate the slope of the linear regression line through numeric `(x, y)` points. The result is NULL when the variance of `x` is zero or there are too few valid points.

```sql
SLOPE(y, x)
```

```sql
SELECT SLOPE(temp_c, sample_sec) FROM V2F_SENSOR_LOG;
```

---

## GROUP_CONCAT {#group_concat}

Concatenates column values within a group into a string.

{{< callout type="warning" >}}
Unavailable in Cluster Edition.
{{< /callout >}}

```sql
GROUP_CONCAT(
    [DISTINCT] column
    [ORDER BY column [ASC | DESC] [, ...]]
    [SEPARATOR str_val]
)
```

```sql
Mach> SELECT GROUP_CONCAT(name) FROM V2F_CONCAT_TABLE GROUP BY id2;
G_NAMES
---------
Jack,Jack,Ram
Jill,Zara,John

Mach> SELECT GROUP_CONCAT(DISTINCT name SEPARATOR '.') FROM V2F_CONCAT_TABLE GROUP BY id2;
G_NAMES
---------
Jack.Ram
Jill.Zara.John
```

---

## TS_CHANGE_COUNT {#ts_change_count}

Count runs of equal values, starting with the first value. For example, 0, 1, 1, 0 forms three runs and returns 3. VARCHAR is unsupported.

{{< callout type="warning" >}}
Unavailable in Cluster Edition.
{{< /callout >}}

```sql
TS_CHANGE_COUNT(column)
```

```sql
Mach> SELECT id, TS_CHANGE_COUNT(ip) FROM V2F_IPCOUNT_TABLE GROUP BY id;
id          TS_CHANGE_COUNT(ip)
--------------------------------
1           4
2           2
```

---

## TOP_K {#top_k}

Returns the `k` most frequent numeric values as a `value:count` string, ordered by descending
frequency and ascending value for ties.

```sql
TOP_K(value, k)
```

```sql
SELECT TOP_K(alarm_code, 3) FROM V2F_EVENT_LOG;
-- Alarm code 2 occurs three times, 1 twice, and 3 once.
-- 2:3,1:2,3:1
```

---

## PERCENTILE_CONT / PERCENTILE_DISC {#percentile_cont--percentile_disc}

Aggregate functions that calculate exact percentiles. `ratio` must be a constant from 0.0 through 1.0.

- `PERCENTILE_CONT` interpolates between adjacent sorted values.
- `PERCENTILE_DISC` selects an observed value.

```sql
PERCENTILE_CONT(value, ratio)
PERCENTILE_DISC(value, ratio)
```

Shorthand functions `P05`, `P10`, `P90`, and `P95` are also available.

```sql
SELECT PERCENTILE_CONT(latency_ms, 0.95) AS p95,
       PERCENTILE_DISC(latency_ms, 0.50) AS p50
FROM V2F_API_LOG;

-- Shorthand
SELECT P05(response_ms), P95(response_ms) FROM V2F_WEB_LOG;
```

---

## APPROX_PERCENTILE {#approx_percentile}

Approximate percentile function, useful for very large datasets when a small error is acceptable.
Shorthands include `APPROX_MEDIAN`, `APPROX_P05`, `APPROX_P10`, `APPROX_P90`, and `APPROX_P95`.

```sql
APPROX_PERCENTILE(value, ratio)
APPROX_MEDIAN(value)
APPROX_P95(value)
```

```sql
SELECT APPROX_PERCENTILE(latency_ms, 0.95) AS ap95,
       APPROX_MEDIAN(latency_ms)            AS amedian
FROM V2F_API_LOG;
```

---

## CUME_DIST {#cume_dist}

Returns the cumulative fraction of rows whose `value` is at most `threshold` (0.0–1.0). This is an
aggregate function, not a window function.

```sql
CUME_DIST(value, threshold)
```

```sql
SELECT CUME_DIST(latency_ms, 100) FROM V2F_API_LOG;
```
