---
type: docs
title: 'Aggregate Functions'
weight: 10
toc: true
aliases:
  - /dbms-9.0/reference/sql/functions/aggregation/
---

{{< dbms_since >}}

Aggregate functions combine values from multiple rows into one result. With GROUP BY, they return
results per group. NULL handling depends on the function; FIRST/LAST preserve a selected NULL return value.

## Quick Reference

| Function | Syntax | Description |
|------|------|------|
| COUNT | `COUNT(*) / COUNT(col)` | All rows or non-NULL rows |
| SUM | `SUM(col)` | Sum |
| KSUM | `KSUM(col)` | Kahan-corrected sum, returns DOUBLE |
| NSUM | `NSUM(col)` | Neumaier-corrected sum, returns DOUBLE |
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
| TS_CHANGE_COUNT | `TS_CHANGE_COUNT(col)` | Number of value changes |
| TOP_K | `TOP_K(col, k)` | k most frequent values |
| PERCENTILE_CONT | `PERCENTILE_CONT(col, ratio)` | Continuous percentile |
| PERCENTILE_DISC | `PERCENTILE_DISC(col, ratio)` | Discrete percentile |
| APPROX_PERCENTILE | `APPROX_PERCENTILE(col, ratio)` | Approximate percentile |
| CUME_DIST | `CUME_DIST(value, threshold)` | Cumulative distribution ratio |

For the selection aggregates, ARG_MIN and ARG_MAX keep the row that came first in the input when
the keys tie, and return a selected value of NULL as it is. FIRST_NOT_NULL and LAST_NOT_NULL need
an explicit sort order on the input. KSUM and NSUM convert to DOUBLE before accumulating, so they
are not a substitute for an exact DECIMAL sum.
KSUM and NSUM exclude NULL and non-finite input, and give NULL when there is no valid input or the
result is non-finite.
For the full data and result comparisons, see
[14.7 Selection Aggregates and Corrected Sums](../../../../time-series-sql/aggregates/).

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
See [the ROWS syntax](../../syntax/window-function-over-syntax/#rows-bnf) and
[the real-data, NULL, tie, and type examples](../../../../time-series-sql/aggregates/).

Run the example after [the common exercise setup](../../../../time-series-sql/#exercise-setup).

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
See [the ROWS syntax](../../syntax/window-function-over-syntax/#rows-bnf) and
[the real-data, NULL, tie, and type examples](../../../../time-series-sql/aggregates/).

Run the example after [the common exercise setup](../../../../time-series-sql/#exercise-setup).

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
See [the ROWS syntax](../../syntax/window-function-over-syntax/#rows-bnf) and
[the real-data, NULL, tie, and type examples](../../../../time-series-sql/aggregates/).

Run the example after [the common exercise setup](../../../../time-series-sql/#exercise-setup).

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
See [the ROWS syntax](../../syntax/window-function-over-syntax/#rows-bnf) and
[the real-data, NULL, tie, and type examples](../../../../time-series-sql/aggregates/).

Run the example after [the common exercise setup](../../../../time-series-sql/#exercise-setup).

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
See [the ROWS syntax](../../syntax/window-function-over-syntax/#rows-bnf) and
[the real-data, NULL, tie, and type examples](../../../../time-series-sql/aggregates/).

Run the example after [the common exercise setup](../../../../time-series-sql/#exercise-setup).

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
See [the ROWS syntax](../../syntax/window-function-over-syntax/#rows-bnf) and
[the real-data, NULL, tie, and type examples](../../../../time-series-sql/aggregates/).

Run the example after [the common exercise setup](../../../../time-series-sql/#exercise-setup).

```sql
SELECT NSUM(V) AS RESULT
FROM (SELECT * FROM TS13_SUM ORDER BY ID) S;
```

RESULT is 1.

## COUNT

Counts records. `COUNT(*)` returns all rows, including NULLs; `COUNT(col)` returns the count of
non-NULL rows.

```sql
COUNT(*)
COUNT(column_name)
```

```sql
Mach> CREATE LOG TABLE count_table (id1 INTEGER, id2 INTEGER);
Mach> INSERT INTO count_table VALUES(1, 1);
Mach> INSERT INTO count_table VALUES(2, 2);
Mach> INSERT INTO count_table VALUES(null, 4);

Mach> SELECT COUNT(*) FROM count_table;
COUNT(*)
---------
3

Mach> SELECT COUNT(id1) FROM count_table;
COUNT(id1)
-----------
2
```

Use `COUNT(*) OVER ()` to show the total on every row. Use `COUNT(*) OVER (PARTITION BY sensor)` to
count rows per sensor and `COUNT(v) OVER (PARTITION BY sensor)` to count non-NULL readings.
[Total counts and running sums](../../syntax/window-function-over-syntax/#sensor-counts)

---

## SUM

Returns the sum of a numeric column.

Machbase 9.0 Standard Edition supports window results in SELECT expressions. Use a window sum
directly in expressions. To aggregate window results with an ordinary SUM, use an outer SELECT.
[Use window functions in SELECT expressions](../../syntax/window-function-over-syntax/#window-combine)

```sql
SUM(column_name)
```

```sql
Mach> SELECT c1, SUM(c2) FROM sum_table GROUP BY c1;
c1          SUM(c2)
--------------------
1           6
2           6
3           4
```

Use `SUM(v) OVER (PARTITION BY sensor ORDER BY tick, id)` for a running sum that keeps each reading.
Specify a `ROWS` frame to sum only recent rows.
[Total counts and running sums](../../syntax/window-function-over-syntax/#window-aggregate)

---

## AVG

Returns the average of a numeric column.

Machbase 9.0 Standard Edition supports window results in SELECT expressions. Subtract a moving
average directly from a reading.
[Moving average deviation](../../../../time-series-sql/rows/#window-deviation)

```sql
AVG(column_name)
```

```sql
Mach> SELECT id1, AVG(id2) FROM avg_table GROUP BY id1;
id1         AVG(id2)
---------------------
1           2
2           2
NULL        4
```

---

## MIN

Returns the minimum of the specified numeric column.

```sql
MIN(column_name)
```

```sql
Mach> SELECT MIN(c1) FROM min_table;
MIN(c1)
--------
1
```

---

## MAX

Returns the maximum of the specified numeric column.

```sql
MAX(column_name)
```

```sql
Mach> SELECT MAX(c) FROM max_table;
MAX(c)
-------
30
```

---

## STDDEV / STDDEV_POP

Returns the sample standard deviation (STDDEV) or population standard deviation (STDDEV_POP) of a column.

```sql
STDDEV(column)
STDDEV_POP(column)
```

```sql
Mach> SELECT c2, STDDEV(c1) FROM stddev_table GROUP BY c2;
c2          STDDEV(c1)
-----------------------
1           0.707107
2           0.707107

Mach> SELECT c2, STDDEV_POP(c1) FROM stddev_table GROUP BY c2;
c2          STDDEV_POP(c1)
---------------------------
1           0.5
2           0.5
```

---

## VARIANCE / VAR_POP

Returns sample variance (VARIANCE) or population variance (VAR_POP).

```sql
VARIANCE(column_name)
VAR_POP(column_name)
```

```sql
Mach> SELECT VARIANCE(c1) FROM var_table;
VARIANCE(c1)
--------------
0.333333

Mach> SELECT VAR_POP(c1) FROM var_table;
VAR_POP(c1)
-------------
0.25
```

---

## FIRST / LAST

Returns `return_expr` from the first (FIRST) or last (LAST) row in each group ordered by
`sort_expr`. Useful for retrieving values at specific points in a time series.

```sql
FIRST(sort_expr, return_expr)
LAST(sort_expr, return_expr)
```

### Composite sort keys

> {{< dbms_since "v8.5.13" >}} {{< dbms_since "v8.7.3" >}} Composite FIRST/LAST and ordered EXTENSION ROLLUP are supported from 8.5.13 in the 8.5 series and 8.7.3 in the 8.7 series. Check the edition limits below.

```text
FIRST((key1 [ASC | DESC], key2 [ASC | DESC], ...), return_expr)
LAST ((key1 [ASC | DESC], key2 [ASC | DESC], ...), return_expr)
```

Specify two or more keys in parentheses as the first argument. Keys are compared from left to right;
the next key is considered only when preceding keys are equal. The default direction is ASC.
FIRST returns the expression from the first row in that order, and LAST from the last row.
The syntax does not limit the number of keys to three.

- Rows with a NULL first key are excluded. NULL secondary keys follow the type's ORDER BY comparison rules.
- A NULL return value in the selected row is returned unchanged.
- Equal values for every key do not identify a particular row. Deterministic selection requires a unique business key.
- Integer types, FLOAT/DOUBLE, DECIMAL, DATETIME, VARCHAR, IPV4/IPV6 sort keys are supported.
  BINARY keys and DISTINCT with composite keys are not supported.
- Ordinary SELECT keys are not restricted to BASETIME and may be comparable expressions such as `seq + 1`.
  Ordered EXTENSION definitions and ROLLUP queries use source columns only.
- An outer ORDER BY sorts output rows; it does not replace the function's selection criteria.
- Additional key reads, comparisons, copies, and state incur costs; unchanged performance is not guaranteed.

event_id distinguishes rows with equal time and seq. The time direction can remain ASC while event_id uses DESC.

```sql
SELECT code,
       FIRST((time, seq, event_id), price) AS first_price,
       LAST((time ASC, seq ASC, event_id DESC), price) AS last_price
  FROM raw_tab
 GROUP BY code;
```

Different key directions in SELECT and ORDER BY select independent candidates. Use the output alias to sort by the displayed aggregate.

```sql
SELECT code, FIRST((time, seq, event_id), price) AS first_price
  FROM raw_tab
 GROUP BY code
 ORDER BY FIRST((time, seq, event_id DESC), price);
```

From 8.7.3, Standard supports an explicit public ROWID as a second or later key, such as
`FIRST((time, ROWID), price)`. It identifies the selected source row, not business or insertion
order. Cluster does not support public ROWID keys. See the
[ROWID example and restrictions](../../../../tag-rollup-usage/extension-rollup/#standard-rowid-key).

[Complete data and ordered ROLLUP example](../../../../tag-rollup-usage/extension-rollup/#composite-first-last).

### Single-key example

```sql
Mach> SELECT group_no, FIRST(id, name) FROM firstlast_table GROUP BY group_no;
group_no    first(id, name)
----------------------------
0           John
1           Grey

Mach> SELECT group_no, LAST(id, name) FROM firstlast_table GROUP BY group_no;
group_no    last(id, name)
---------------------------
0           Ryan
1           Kyle
```

---

## SUMSQ

Returns the sum of squared numeric values.

```sql
SUMSQ(value)
```

```sql
Mach> SELECT c1, SUMSQ(c2) FROM sumsq_table GROUP BY c1;
c1          SUMSQ(c2)
----------------------
1           14
2           41
```

---

## MEDIAN

Returns the exact median of a numeric expression.

```sql
MEDIAN(value)
```

```sql
SELECT MEDIAN(temp_c) FROM sensor_log;
```

---

## MODE

Returns the most frequent numeric value. If multiple values tie, returns the smallest.

```sql
MODE(value)
```

```sql
SELECT MODE(alarm_code) FROM event_log;
```

---

## AREA

Calculates the area under a curve of numeric `(x, y)` points using trapezoidal integration. Returns
NULL with fewer than two valid points.

```sql
AREA(y, x)
```

```sql
SELECT AREA(power_kw, sample_sec) FROM power_log;
```

---

## SLOPE

Calculates the slope of the linear regression line for numeric `(x, y)` points. Returns NULL if x
has zero variance or there are insufficient valid data.

```sql
SLOPE(y, x)
```

```sql
SELECT SLOPE(temp_c, sample_sec) FROM sensor_log;
```

---

## GROUP_CONCAT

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
Mach> SELECT GROUP_CONCAT(name) FROM concat_table GROUP BY id2;
G_NAMES
---------
Jack,Jack,Ram
Jill,Zara,John

Mach> SELECT GROUP_CONCAT(DISTINCT name SEPARATOR '.') FROM concat_table GROUP BY id2;
G_NAMES
---------
Jack.Ram
Jill.Zara.John
```

---

## TS_CHANGE_COUNT

Returns the number of changes in time-ordered column values. VARCHAR is not supported.

{{< callout type="warning" >}}
Unavailable in Cluster Edition.
{{< /callout >}}

```sql
TS_CHANGE_COUNT(column)
```

```sql
Mach> SELECT id, TS_CHANGE_COUNT(ip) FROM ipcount_table GROUP BY id;
id          TS_CHANGE_COUNT(ip)
--------------------------------
1           4
2           2
```

---

## TOP_K

Returns the k most frequent numeric values as a `value:count` string, ordered by descending
frequency and ascending value for ties.

```sql
TOP_K(value, k)
```

```sql
SELECT TOP_K(alarm_code, 3) FROM event_log;
-- Example result: 101:532,205:317,301:90
```

---

## PERCENTILE_CONT / PERCENTILE_DISC

Aggregate functions that calculate exact percentiles. `ratio` must be a constant from 0.0 through 1.0.

- `PERCENTILE_CONT`: Interpolates between adjacent sorted values.
- `PERCENTILE_DISC`: Selects an observed value.

```sql
PERCENTILE_CONT(value, ratio)
PERCENTILE_DISC(value, ratio)
```

Shorthand functions `P05`, `P10`, `P90`, and `P95` are also available.

```sql
SELECT PERCENTILE_CONT(latency_ms, 0.95) AS p95,
       PERCENTILE_DISC(latency_ms, 0.50) AS p50
FROM api_log;

-- Shorthand
SELECT P05(response_ms), P95(response_ms) FROM web_log;
```

---

## APPROX_PERCENTILE

Approximate percentile function, useful for very large datasets when a small error is acceptable.
Shorthands include APPROX_MEDIAN, APPROX_P05, APPROX_P10, APPROX_P90, and APPROX_P95.

```sql
APPROX_PERCENTILE(value, ratio)
APPROX_MEDIAN(value)
APPROX_P95(value)
```

```sql
SELECT APPROX_PERCENTILE(latency_ms, 0.95) AS ap95,
       APPROX_MEDIAN(latency_ms)            AS amedian
FROM api_log;
```

---

## CUME_DIST

Returns the cumulative fraction of rows whose `value` is at most `threshold` (0.0–1.0). This is an
aggregate function, not a window function.

```sql
CUME_DIST(value, threshold)
```

```sql
SELECT CUME_DIST(latency_ms, 100) FROM api_log;
```
