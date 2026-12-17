---
type: docs
title: '14.6 The ROWS Window Frame'
weight: 60
toc: true
aliases:
  - /dbms-9.0/time-series-sql/rows/
---

{{< dbms_since "v9.0.0" >}}

This computes moving averages and cumulative sums.
You specify how many **rows** before and after the current row to aggregate together.

It is easy to confuse with [WINDOW JOIN](../joins/window/). The two use different bases.

| Feature | Range basis |
|---|---|
| The ROWS frame | A **row count** in sorted order, as in "the 2 preceding rows" |
| [WINDOW JOIN](../joins/window/) | A **length of time**, as in "the last 60 seconds" |

The two behave alike when the collection interval is regular, but the results diverge sharply when
it is irregular.
Across a sparsely measured span, "the 2 preceding rows" can reach much further back.

`PARTITION BY` separates the computation per device, and the frame is clipped at the partition
boundary (example 9).

Combine the frame boundaries as follows.

| Written as | Range |
|---|---|
| `ROWS BETWEEN 2 PRECEDING AND CURRENT ROW` | 2 preceding rows + the current row = a 3-row moving aggregate |
| `ROWS 2 PRECEDING` | The shorthand for the same thing (example 5) |
| `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` | Accumulates from the start to the current row |
| `ROWS BETWEEN 1 PRECEDING AND 1 FOLLOWING` | A centred moving aggregate including one row either side |
| `ROWS BETWEEN CURRENT ROW AND UNBOUNDED FOLLOWING` | Accumulates backwards from the current row to the end |

Both ends are inclusive, and the width is an integer statement constant of 0 or more, or an integer
bind. NULL, a negative value, a non-integer, and a width that depends on the input row are not
allowed. A frame that lies outside the partition is an empty frame, where COUNT is 0 and the other
aggregates follow their empty-input rules.

For a `ROWS` frame, the `ORDER BY` inside `OVER` must distinguish rows **uniquely**.
When rows share a time, add a secondary key such as ID inside the `OVER`.
The final `ORDER BY` at the end only sets the output order and cannot resolve a tie in the frame
computation (example 7).

Applied to a SAMPLE result, a bucket created by FILL counts as a row too.
Buckets with no real observation can end up in the denominator of a moving average, so when using it
with [FILL](../sample/fill/), confirm the computation is the one you intended.

The full definition of the writing order and argument restrictions is in
[the full BNF of OVER and ROWS](../../reference/sql/syntax/window-function-over-syntax/#rows-bnf).

The examples below use TS13_MOTOR. It has 18 rows, ID 101 through 118, and VALUE runs 0, 16, 64,
100, 144, 256, 324, 484, and so on.

Check [the common setup and cleanup](../#exercise-setup) first. The SQL below runs after setup.sql.

## Choosing an Example

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [A moving sum of the 2 preceding rows and the current one](#example-1) | Working |
| 2 | [A cumulative sum from the start to the current row](#example-2) | Working |
| 3 | [A moving average over one row either side](#example-3) | Working |
| 4 | [COUNT=0 on an empty frame](#example-4) | Working |
| 5 | [The shorthand ROWS form](#example-5) | Working |
| 6 | [A sum from the current row to the end](#example-6) | Working |
| 7 | [An ambiguous sort order inside the window](#example-7) | Error check |
| 8 | [A negative frame width](#example-8) | Error check |
| 9 | [Per-device frames never cross into each other](#example-9) | Working |

## 1. A Moving Sum of the 2 Preceding Rows and the Current One {#example-1}

This is a 3-row moving sum. ID 103 gives `0 + 16 + 64 = 80` and ID 104 gives
`16 + 64 + 100 = 180`.
The first two rows have too few preceding rows to gather and add only the rows that exist.
ID 101 has only its own value, 0, and ID 102 gives `0 + 16 = 16`.
A short frame does not become NULL, so note that moving averages near the start of a span rest on
few samples.

[Download SQL](/assets/dbms-9.0/time-series-sql/rows/01.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/rows/01.json)

```sql
SELECT ID,SUM(VALUE) OVER(PARTITION BY NAME ORDER BY TIME,ID ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) AS RESULT
FROM TS13_MOTOR WHERE NAME='edu27_main' ORDER BY ID;
```

The first 8 of **18 rows**.

| ID | RESULT |
| --- | --- |
| 101 | 0 |
| 102 | 16 |
| 103 | 80 |
| 104 | 180 |
| 105 | 308 |
| 106 | 500 |
| 107 | 724 |
| 108 | 1064 |


## 2. A Cumulative Sum from the Start to the Current Row {#example-2}

`UNBOUNDED PRECEDING` adds everything from the partition's first row to the current one.
It diverges from example 1 at ID 105: the moving sum is `64 + 100 + 144 = 308` while the cumulative
sum is `0 + 16 + 64 + 100 + 144 = 324`.
Use it for values that build up from the beginning, such as a production total.

[Download SQL](/assets/dbms-9.0/time-series-sql/rows/02.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/rows/02.json)

```sql
SELECT ID,SUM(VALUE) OVER(PARTITION BY NAME ORDER BY TIME,ID ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS RESULT
FROM TS13_MOTOR WHERE NAME='edu27_main' ORDER BY ID;
```

The first 8 of **18 rows**.

| ID | RESULT |
| --- | --- |
| 101 | 0 |
| 102 | 16 |
| 103 | 80 |
| 104 | 180 |
| 105 | 324 |
| 106 | 580 |
| 107 | 904 |
| 108 | 1388 |

### Compare total and running counts {#frame-cost}

[Window aggregate lab](/assets/dbms-9.0/time-series-sql/window-aggregate/samples.zip) ·
[02-count.sql](/assets/dbms-9.0/time-series-sql/window-aggregate/02-count.sql) ·
[03-running-sum.sql](/assets/dbms-9.0/time-series-sql/window-aggregate/03-running-sum.sql)

Both queries use the
[six sensor rows](../../reference/sql/syntax/window-function-over-syntax/#sensor-counts). Run
`01-setup.sql` first and `07-cleanup.sql` after both queries.

```sql
SELECT id, sensor,
       COUNT(*) OVER () AS total_rows,
       COUNT(*) OVER (PARTITION BY sensor) AS n_rows,
       COUNT(v) OVER (PARTITION BY sensor) AS n_values,
       COUNT(*) OVER (PARTITION BY sensor ORDER BY tick, id) AS running_count
FROM DOC_WIN4718
ORDER BY id;

SELECT id, sensor, v,
       SUM(v) OVER (PARTITION BY sensor ORDER BY tick, id) AS running_sum
FROM DOC_WIN4718
ORDER BY id;
```

Match the two results by `id` to compare them.

| id | sensor | v | total_rows | n_rows | n_values | running_count | running_sum |
|---:|---|---:|---:|---:|---:|---:|---:|
| 1 | A | 5 | 6 | 4 | 3 | 1 | 5 |
| 2 | A | 7 | 6 | 4 | 3 | 2 | 12 |
| 3 | A | 3 | 6 | 4 | 3 | 3 | 15 |
| 4 | A | NULL | 6 | 4 | 3 | 4 | 15 |
| 5 | B | NULL | 6 | 2 | 1 | 1 | NULL |
| 6 | B | 9 | 6 | 2 | 1 | 2 | 9 |

`n_rows` counts all rows per sensor. `running_count` counts through the current row in `tick, id`
order. `COUNT(*)` includes rows with NULL readings, so row 5 has a count of 1 and a NULL sum.

A full-partition COUNT is computed once per partition. A numeric SUM from the start through the
current row adds only new values. `ROWS` advances by row, while `RANGE` includes peers together.
Moving frames are scanned again for each output row.

### Deviation from a moving average {#window-deviation}

[Use window functions in SELECT expressions](../../reference/sql/syntax/window-function-over-syntax/#window-expressions)
· [01-setup.sql](/assets/dbms-9.0/time-series-sql/window-expression/01-setup.sql) ·
[05-multiple.sql](/assets/dbms-9.0/time-series-sql/window-expression/05-multiple.sql) ·
[10-cleanup.sql](/assets/dbms-9.0/time-series-sql/window-expression/10-cleanup.sql)

Use `DOC_LAG_SENSOR` from `01-setup.sql` for this separate exercise. Subtract the average of the
current and preceding readings from the current value.

```sql
SELECT name, time, value,
       value - AVG(value) OVER (
           PARTITION BY name ORDER BY time
           ROWS BETWEEN 1 PRECEDING AND CURRENT ROW
       ) AS deviation
FROM DOC_LAG_SENSOR
ORDER BY name, time;
```

The first frame contains just 100, so the difference is 0. The next two differences are
`110 − 105 = 5` and `120 − 115 = 5`.

### Which rows to aggregate and which to display {#filter-scope}

[05-filter.sql](/assets/dbms-9.0/time-series-sql/window-aggregate/05-filter.sql)

When displaying samples from 100 onward, decide whether to include sample 99 in the sum. Use a lab
database where `measurements` is unused. This is a separate example with unique `sample_id` values
per device.

```sql
CREATE LOG TABLE measurements (device_id VARCHAR(16), sample_id INTEGER, value INTEGER);
INSERT INTO measurements VALUES ('A', 99, 10);
INSERT INTO measurements VALUES ('A', 100, 5);
```

**Sum only the selected rows**

A `WHERE` in the same SELECT removes row 99 before aggregation. The running sum at 100 is **5**.

```sql
SELECT device_id, sample_id,
       SUM(value) OVER (PARTITION BY device_id ORDER BY sample_id) AS running_sum
FROM measurements
WHERE sample_id >= 100
ORDER BY device_id, sample_id;
```

**Include earlier readings and filter the output**

The inline view adds 10 from sample 99 and 5 from sample 100. The outer SELECT displays only sample
100 with a running sum of **15**.

```sql
SELECT device_id, sample_id, running_sum
FROM (
    SELECT device_id, sample_id,
           SUM(value) OVER (PARTITION BY device_id ORDER BY sample_id) AS running_sum
    FROM measurements
) m
WHERE sample_id >= 100
ORDER BY device_id, sample_id;
```

| WHERE placement | device_id | sample_id | running_sum |
|---|---|---:|---:|
| Before aggregation | A | 100 | 5 |
| After aggregation | A | 100 | 15 |

The same rule applies to counts. Filter first to count today’s readings. To display today’s rows
with the all-time count, compute the count first and filter by date in the outer SELECT.

```sql
DROP TABLE measurements;
```

## 3. A Moving Average over One Row Either Side {#example-3}

`1 PRECEDING AND 1 FOLLOWING` is a centred moving average that includes **future rows too**.
ID 103 gives `(16 + 64 + 100) / 3 = 60`.
The first row, ID 101, has no preceding row and averages just 2 rows as `(0 + 16) / 2 = 8`.

Because it uses future rows it is unsuited to real-time computation.
Use it in after-the-fact analysis where you want to smooth noise and see the trend.

[Download SQL](/assets/dbms-9.0/time-series-sql/rows/03.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/rows/03.json)

```sql
SELECT ID,AVG(VALUE) OVER(PARTITION BY NAME ORDER BY TIME,ID ROWS BETWEEN 1 PRECEDING AND 1 FOLLOWING) AS RESULT
FROM TS13_MOTOR WHERE NAME='edu27_main' ORDER BY ID;
```

The first 8 of **18 rows**.

| ID | RESULT |
| --- | --- |
| 101 | 8 |
| 102 | 26.66666667 |
| 103 | 60 |
| 104 | 102.6666667 |
| 105 | 166.6666667 |
| 106 | 241.3333333 |
| 107 | 354.6666667 |
| 108 | 461.3333333 |


## 4. COUNT=0 on an Empty Frame {#example-4}

`BETWEEN 2 FOLLOWING AND 2 FOLLOWING` points at exactly one row, two rows after the current one.
For the first 8 rows shown in the table that row exists, so COUNT is 1.
For the partition's last two rows there is no row two places later, so the frame is empty and COUNT
is 0.
COUNT is 0 on an empty frame while AVG and SUM are NULL, so reading both results together tells you
whether the frame was empty.

[Download SQL](/assets/dbms-9.0/time-series-sql/rows/04.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/rows/04.json)

```sql
SELECT ID,COUNT(*) OVER(PARTITION BY NAME ORDER BY TIME,ID ROWS BETWEEN 2 FOLLOWING AND 2 FOLLOWING) AS RESULT
FROM TS13_MOTOR WHERE NAME='edu27_main' ORDER BY ID;
```

The first 8 of **18 rows**.

| ID | RESULT |
| --- | --- |
| 101 | 1 |
| 102 | 1 |
| 103 | 1 |
| 104 | 1 |
| 105 | 1 |
| 106 | 1 |
| 107 | 1 |
| 108 | 1 |


## 5. The Shorthand ROWS Form {#example-5}

`ROWS 2 PRECEDING` is shorthand for `ROWS BETWEEN 2 PRECEDING AND CURRENT ROW`.
The result is exactly the same as example 1.
With no upper bound written, the default runs to the current row.

[Download SQL](/assets/dbms-9.0/time-series-sql/rows/05.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/rows/05.json)

```sql
SELECT ID,SUM(VALUE) OVER(PARTITION BY NAME ORDER BY TIME,ID ROWS 2 PRECEDING) AS RESULT
FROM TS13_MOTOR WHERE NAME='edu27_main' ORDER BY ID;
```

The first 8 of **18 rows**.

| ID | RESULT |
| --- | --- |
| 101 | 0 |
| 102 | 16 |
| 103 | 80 |
| 104 | 180 |
| 105 | 308 |
| 106 | 500 |
| 107 | 724 |
| 108 | 1064 |


## 6. A Sum from the Current Row to the End {#example-6}

`CURRENT ROW AND UNBOUNDED FOLLOWING` is a cumulative sum with the direction reversed.
The value at the first row, ID 101, is the grand total of 15916, and ID 103 gives 15900, with the
preceding 0 and 16 removed.
Use it for values that accumulate towards the end, such as "work remaining".

[Download SQL](/assets/dbms-9.0/time-series-sql/rows/06.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/rows/06.json)

```sql
SELECT ID,SUM(VALUE) OVER(PARTITION BY NAME ORDER BY TIME,ID ROWS BETWEEN CURRENT ROW AND UNBOUNDED FOLLOWING) AS RESULT
FROM TS13_MOTOR WHERE NAME='edu27_main' ORDER BY ID;
```

The first 8 of **18 rows**.

| ID | RESULT |
| --- | --- |
| 101 | 15916 |
| 102 | 15916 |
| 103 | 15900 |
| 104 | 15836 |
| 105 | 15736 |
| 106 | 15592 |
| 107 | 15336 |
| 108 | 15012 |


## 7. An Ambiguous Sort Order inside the Window {#example-7}

`TS13_TIES` holds rows at the same time, so `ORDER BY TIME` alone does not settle the order.
There is no way to know which row is "the preceding row", so it is rejected.
A secondary key must be added **inside the OVER**, as in `OVER(ORDER BY TIME, ID ...)`.
Fixing the final `ORDER BY` at the end does not resolve it.

[Download SQL](/assets/dbms-9.0/time-series-sql/rows/07.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/rows/07.json)

```sql
SELECT ID,SUM(VALUE) OVER(ORDER BY TIME ROWS 1 PRECEDING) FROM TS13_TIES;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

{{< dbms_version_status "changed" "v9.0.0" >}}

```text
[ERR-02391: E_TIE_CONFLICT: ROWS found duplicate ORDER BY keys within a partition. Add a unique secondary key to ORDER BY inside OVER.]
```

Add a secondary key inside `OVER`, for example `ORDER BY TIME, SEQ`. Use `RANGE` for a running total
shared by rows at the same time. [Resolve ties](../../troubleshooting/tie-conflict/#row-order)

<details>
<summary>Earlier diagnostic · ERR-02037 / SQLSTATE 42804</summary>

```text
Function [E_TIE_CONFLICT] argument data type does not match.
```

[Compatibility with earlier servers](../../troubleshooting/tie-conflict/#compatibility)

</details>

## 8. A Negative Frame Width {#example-8}

A frame width must be 0 or more. `-1 PRECEDING` has no definable meaning and is rejected.
The width must be an integer statement constant or an integer bind; an expression that varies per
row cannot be used.

[Download SQL](/assets/dbms-9.0/time-series-sql/rows/08.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/rows/08.json)

```sql
SELECT ID,SUM(VALUE) OVER(ORDER BY TIME,ID ROWS BETWEEN -1 PRECEDING AND CURRENT ROW) FROM TS13_MOTOR;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_ROWS_BOUND).
```


## 9. Per-Device Frames Never Cross into Each Other {#example-9}

With `PARTITION BY NAME` the frame is clipped at the device boundary.
Device B's first row has no "preceding row", so it aggregates only its own value and does not pull
in the last value of device A emitted before it.
Without `PARTITION BY`, values from different devices mix into one moving average, so always specify
it.

[Download SQL](/assets/dbms-9.0/time-series-sql/rows/09.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/rows/09.json)

```sql
SELECT NAME,ID,SUM(VALUE) OVER(PARTITION BY NAME ORDER BY TIME,ID ROWS BETWEEN 1 PRECEDING AND CURRENT ROW) AS RESULT
FROM TS13_FILL ORDER BY NAME,TIME,ID;
```

The result is **5 rows**.

| NAME | ID | RESULT |
| --- | --- | --- |
| A | 201 | 20 |
| A | 202 | 44 |
| A | 203 | 54 |
| B | 204 | 10 |
| B | 205 | 26 |

## Moving sums and averages by TEXT topic {#topic-rows}

In Machbase 9.0 Standard Edition, `PARTITION BY topic` groups rows by the entire topic. Sum and
average the preceding and current rows within each topic. Run this example independently.

```sql
CREATE LOG TABLE DOC_MQTT (seq INTEGER, topic TEXT, reading DOUBLE);
INSERT INTO DOC_MQTT VALUES (1, 'factory/line01/motor/temperature', 25);
INSERT INTO DOC_MQTT VALUES (2, 'factory/line02/motor/temperature', 80);
INSERT INTO DOC_MQTT VALUES (3, 'factory/line01/motor/temperature', 27);
INSERT INTO DOC_MQTT VALUES (4, 'factory/line02/motor/temperature', 85);

SELECT seq, topic, reading,
       SUM(reading) OVER (
           PARTITION BY topic ORDER BY seq
           ROWS BETWEEN 1 PRECEDING AND CURRENT ROW
       ) AS moving_sum,
       AVG(reading) OVER (
           PARTITION BY topic ORDER BY seq
           ROWS BETWEEN 1 PRECEDING AND CURRENT ROW
       ) AS moving_avg
FROM DOC_MQTT
ORDER BY seq;
```

| seq | topic | reading | moving_sum | moving_avg |
|---:|---|---:|---:|---:|
| 1 | factory/line01/motor/temperature | 25 | 25 | 25 |
| 2 | factory/line02/motor/temperature | 80 | 80 | 80 |
| 3 | factory/line01/motor/temperature | 27 | 52 | 26 |
| 4 | factory/line02/motor/temperature | 85 | 165 | 82.5 |

Row 3 averages 25 and 27 from the same line, giving 26. The first frame of each topic contains just
the current reading.

```sql
DROP TABLE DOC_MQTT;
```

[06-rows.sql](/assets/dbms-9.0/time-series-sql/text-partition/06-rows.sql) ·
[Partition by a TEXT value](../../reference/sql/syntax/window-function-over-syntax/#text-partition)

## Order missing values

{{< dbms_since "v9.0.0" >}}

Use NULLS LAST on the window sort key to process missing values last. Break ties with a unique
secondary key.

[Ranking example](../../reference/sql/syntax/window-function-over-syntax/)
