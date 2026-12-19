---
type: dbms
title: Window functions with OVER, ROWS, and RANGE
weight: 80
toc: true
description: Keep every measurement row while calculating previous values, per-device ranks, and running totals. Check the effects of ties and missing readings.
aliases:
  - /dbms/reference/sql/syntax/window-function-over-syntax/
  - /dbms-9.0/reference/sql/syntax/window-function-over-syntax/
---

{{< dbms_since >}}

Use `OVER` to display a change from the previous reading or a device total alongside each original measurement. The following exercises use Standard Edition.

| Value to display | How to calculate it |
|---|---|
| Change from the previous reading | [Subtract LAG to calculate a change](#window-expressions) |
| Previous temperature for each MQTT topic | [Identify devices by TEXT](#text-partition), then [compare temperatures](#mqtt-lag) |
| Rank after a tie | [Compare RANK and DENSE_RANK](#topic-ranks) |
| Average of the current row and the two preceding rows | [ROWS 2 PRECEDING](#rows-bnf) |
| Count including rows with no measurement | [Compare COUNT(*) and COUNT(value)](#sensor-counts) |
| Accumulate two rows with the same timestamp together | [Compare RANGE and ROWS](#peers90) |

## Syntax {#syntax}

{{< sql_syntax name="over" >}}

{{< sql_syntax name="rows" >}}

```text
LAG(value_expression [, offset]) OVER (
    [PARTITION BY partition_expression [, ...]]
    [ORDER BY sort_key [, ...]]
)

LEAD(value_expression [, offset]) OVER (
    [PARTITION BY partition_expression [, ...]]
    [ORDER BY sort_key [, ...]]
)
```

| Element | Description |
|------|------|
| `value_expression` | Value from an earlier or later row |
| `offset` | Number of rows from the current row. In 9.0 the default is 1. Specify an integer of 1 or greater. |
| `PARTITION BY` | List of expressions that divide rows into groups for comparison. Omitting it treats all result rows as one group. |
| `ORDER BY` | List of expressions that determine the comparison order within each group |

`OVER` is required. Inside the parentheses, `PARTITION BY` and `ORDER BY` are optional. For chronological comparisons, specify an order such as `ORDER BY time`. That expression alone cannot distinguish rows with identical sort values. To order the final output, also add `ORDER BY` at the end of the SELECT.

### Check changes over three readings {#check-changes-over-three-readings}

{{< dbms_since "v9.0.0" >}}

Insert the following three rows into an empty practice database. Both `LAG(val)` and `LAG(val,1)` return the preceding row's value, so you can show it and calculate the change in one statement.

```sql
CREATE LOG TABLE V2QRC_W(id INTEGER, val DOUBLE);
INSERT INTO V2QRC_W VALUES (1, 10);
INSERT INTO V2QRC_W VALUES (2, 12);
INSERT INTO V2QRC_W VALUES (3, 11);

SELECT id, val,
       LAG(val,1) OVER (ORDER BY id) AS prev_val,
       val - LAG(val,1) OVER (ORDER BY id) AS delta
FROM V2QRC_W ORDER BY id;
```

| ID | VAL | PREV_VAL | DELTA |
|---:|---:|---:|---:|
| 1 | 10 | NULL | NULL |
| 2 | 12 | 10 | 2 |
| 3 | 11 | 12 | −1 |

The first row shows NULL because it has no predecessor. The signs in the second and third rows tell you whether the reading rose or fell. `LAG(val,0)` and a third argument for a default as in `LAG(val,1,0)` are rejected with `ERR-02036`. After checking, drop `V2QRC_W`, which is used only for this exercise. Later examples do not need it.

<a id="text-partition-ref"></a>

### Partition by a TEXT value {#text-partition}

{{< dbms_since "v9.0.0" >}}

In Machbase 9.0 Standard Edition, `PARTITION BY` accepts a TEXT column or an expression returning
TEXT. It compares the length and every byte, so even topics differing only in their last character
form separate partitions. Cluster Edition does not support `OVER`.

[Download all examples](/assets/dbms/en/9.0/time-series-sql/text-partition/samples.zip) ·
[01-basic.sql](/assets/dbms-9.0/time-series-sql/text-partition/01-basic.sql) ·
[02-cast-comparison.sql](/assets/dbms-9.0/time-series-sql/text-partition/02-cast-comparison.sql)

#### Find the preceding row in each topic {#find-the-preceding-row-in-each-topic}

The rows alternate between two topics. Choose an unused table name and keep the table until you
finish comparing the queries.

```sql
CREATE LOG TABLE DOC_TOPIC (id INTEGER, topic TEXT);
INSERT INTO DOC_TOPIC VALUES (1, 'abcdA');
INSERT INTO DOC_TOPIC VALUES (2, 'abcdB');
INSERT INTO DOC_TOPIC VALUES (3, 'abcdA');
INSERT INTO DOC_TOPIC VALUES (4, 'abcdB');

SELECT id, topic,
       LAG(id, 1) OVER (PARTITION BY topic ORDER BY id) AS prev_id
FROM DOC_TOPIC
ORDER BY id;
```

| id | topic | prev_id |
|---:|---|---:|
| 1 | abcdA | NULL |
| 2 | abcdB | NULL |
| 3 | abcdA | 1 |
| 4 | abcdB | 2 |

The IDs in `abcdA` are 1 and 3. Those in `abcdB` are 2 and 4. Each topic starts with NULL because it
has no preceding row. Row 3 refers back to row 1 in its own topic.

#### Separate partitioning from ordering {#separate-partitioning-from-ordering}

| Where to specify it | TEXT | Purpose |
|---|---|---|
| `PARTITION BY topic` | O | Group rows by topic. |
| `OVER (ORDER BY topic)` | X | A TEXT sort key inside the window raises `ERR-02353`. |
| `ORDER BY topic, id` | O | Sort the final result at the end of SELECT. |

```sql
SELECT id, topic,
       LAG(id, 1) OVER (PARTITION BY topic ORDER BY id) AS prev_id
FROM DOC_TOPIC
ORDER BY topic, id;
```

The inner `ORDER BY id` determines the preceding row. The final sort displays IDs 1, 3, 2, 4 without
changing their `prev_id` values.

#### VARCHAR casts and compatibility with earlier versions {#varchar-casts-and-compatibility-with-earlier-versions}

```sql
SELECT id, topic,
       LAG(id, 1) OVER (PARTITION BY CAST(topic AS VARCHAR(4)) ORDER BY id) AS prev_id
FROM DOC_TOPIC
ORDER BY id;

SELECT id, topic,
       LAG(id, 1) OVER (PARTITION BY CAST(topic AS VARCHAR(5)) ORDER BY id) AS prev_id
FROM DOC_TOPIC
ORDER BY id;
```

| id | topic | TEXT | VARCHAR(4) | VARCHAR(5) |
|---:|---|---:|---:|---:|
| 1 | abcdA | NULL | NULL | NULL |
| 2 | abcdB | NULL | 1 | NULL |
| 3 | abcdA | 1 | 2 | 1 |
| 4 | abcdB | 2 | 3 | 2 |

The last three columns show `prev_id` for each key type. Casting to `VARCHAR(4)` turns both topics
into `abcd`. The query succeeds, but row 2 now points to row 1 from a different topic.

On versions without TEXT partition keys, use a unique ID per topic. Before casting to VARCHAR,
ensure every key fits the specified **byte length**, including multibyte characters.

```sql
DROP TABLE DOC_TOPIC;
```

<details>
<summary>Earlier version example for topics up to 80 bytes each</summary>

```sql
CREATE LOG TABLE DOC_TOPIC (id INTEGER, topic TEXT);
INSERT INTO DOC_TOPIC VALUES (1, 'a');
INSERT INTO DOC_TOPIC VALUES (2, 'b');
INSERT INTO DOC_TOPIC VALUES (3, 'a');
INSERT INTO DOC_TOPIC VALUES (4, 'b');
SELECT id, LAG(id, 1) OVER (
    PARTITION BY CAST(topic AS VARCHAR(80)) ORDER BY id
) AS prev_id
FROM DOC_TOPIC ORDER BY id;
DROP TABLE DOC_TOPIC;
```

</details>

#### Partition by device and topic {#partition-by-device-and-topic}

All keys must match within a partition. TEXT can appear first or last. Row 3 has spaces around its
topic. Rows 5 and 9 contain a single space.

```sql
CREATE LOG TABLE DOC_DEVICE (seq INTEGER, device_id INTEGER, topic TEXT);
INSERT INTO DOC_DEVICE VALUES (1, 1, 'temp');
INSERT INTO DOC_DEVICE VALUES (2, 2, 'temp');
INSERT INTO DOC_DEVICE VALUES (3, 1, ' temp ');
INSERT INTO DOC_DEVICE VALUES (4, 1, NULL);
INSERT INTO DOC_DEVICE VALUES (5, 1, ' ');
INSERT INTO DOC_DEVICE VALUES (6, 1, 'temp');
INSERT INTO DOC_DEVICE VALUES (7, 2, 'temp');
INSERT INTO DOC_DEVICE VALUES (8, 1, NULL);
INSERT INTO DOC_DEVICE VALUES (9, 1, ' ');

SELECT seq, device_id, topic,
       LAG(seq, 1) OVER (PARTITION BY device_id, topic ORDER BY seq) AS p
FROM DOC_DEVICE
ORDER BY seq;

SELECT seq, device_id, topic,
       LAG(seq, 1) OVER (PARTITION BY device_id, TRIM(topic) ORDER BY seq) AS p
FROM DOC_DEVICE
ORDER BY seq;
```

| seq | device_id | topic | Original topic | TRIM(topic) |
|---:|---:|---|---:|---:|
| 1 | 1 | `'temp'` | NULL | NULL |
| 2 | 2 | `'temp'` | NULL | NULL |
| 3 | 1 | `' temp '` | NULL | 1 |
| 4 | 1 | NULL | NULL | NULL |
| 5 | 1 | `' '` | NULL | NULL |
| 6 | 1 | `'temp'` | 1 | 3 |
| 7 | 2 | `'temp'` | 2 | 2 |
| 8 | 1 | NULL | 4 | 4 |
| 9 | 1 | `' '` | 5 | 5 |

The last two columns show `p` from each query. Reversing the keys to `PARTITION BY topic, device_id`
gives the same groups. With `TRIM(topic)`, rows 3 and 1 belong to the same group.

NULL topics group together when the device ID matches. An empty string after trimming is distinct
from NULL. Comparison includes bytes following an embedded NUL.

```sql
DROP TABLE DOC_DEVICE;
```

[04-composite.sql](/assets/dbms-9.0/time-series-sql/text-partition/04-composite.sql) ·
[08-errors.sql](/assets/dbms-9.0/time-series-sql/text-partition/08-errors.sql)

#### Check unsupported keys {#check-unsupported-keys}

Run `08-errors.sql` separately, one statement at a time. TEXT is invalid at any position in the
window sort list. BINARY and JSON cannot be partition keys. Each of the four SELECT statements
returns `ERR-02353`.

```sql
CREATE LOG TABLE DOC_BAD_KEY (id INTEGER, topic TEXT, b BINARY, j JSON);
INSERT INTO DOC_BAD_KEY VALUES (1, 'abcdA', NULL, NULL);

SELECT LAG(id, 1) OVER (ORDER BY topic)
FROM DOC_BAD_KEY;

SELECT LAG(id, 1) OVER (PARTITION BY topic ORDER BY id, topic)
FROM DOC_BAD_KEY;

SELECT LAG(id, 1) OVER (PARTITION BY b ORDER BY id)
FROM DOC_BAD_KEY;

SELECT LAG(id, 1) OVER (PARTITION BY topic, j ORDER BY id)
FROM DOC_BAD_KEY;

DROP TABLE DOC_BAD_KEY;
```

## Supported window functions {#supported-window-functions}

<a id="topic-ranks-ref"></a>

| Function | Description |
|------|------|
| `LAG(value [, n])` | Value n rows before the current row in the same group |
| `LEAD(value [, n])` | Value n rows after the current row in the same group |

The function returns NULL if the referenced row does not exist. `offset` counts rows. With irregular measurements, the preceding row need not have been recorded exactly one second or one minute earlier.

<a id="topic-ranks-ref-2"></a>

### Number and rank rows within a topic {#topic-ranks}

Use `id` for the preceding row, following row and row number. Rank measurements by `reading` within
each topic.

```sql
CREATE LOG TABLE DOC_RANK (id INTEGER, topic TEXT, reading INTEGER);
INSERT INTO DOC_RANK VALUES (1, 'A', 10);
INSERT INTO DOC_RANK VALUES (2, 'B', 5);
INSERT INTO DOC_RANK VALUES (3, 'A', 10);
INSERT INTO DOC_RANK VALUES (4, 'B', 7);
INSERT INTO DOC_RANK VALUES (5, 'A', 20);

SELECT id, topic, reading,
       LAG(id, 1) OVER (PARTITION BY topic ORDER BY id) AS prev_id,
       LEAD(id, 1) OVER (PARTITION BY topic ORDER BY id) AS next_id,
       ROW_NUMBER() OVER (PARTITION BY topic ORDER BY id) AS rn,
       RANK() OVER (PARTITION BY topic ORDER BY reading) AS rnk,
       DENSE_RANK() OVER (PARTITION BY topic ORDER BY reading) AS dense_rnk
FROM DOC_RANK
ORDER BY id;
```

| id | topic | reading | prev_id | next_id | rn | rnk | dense_rnk |
|---:|---|---:|---:|---:|---:|---:|---:|
| 1 | A | 10 | NULL | 3 | 1 | 1 | 1 |
| 2 | B | 5 | NULL | 4 | 1 | 1 | 1 |
| 3 | A | 10 | 1 | 5 | 2 | 1 | 1 |
| 4 | B | 7 | 2 | NULL | 2 | 2 | 2 |
| 5 | A | 20 | 3 | NULL | 3 | 3 | 2 |

Two rows in topic A tie for first place. The next row has rank 3 with `RANK` and rank 2 with `DENSE_RANK`.

```sql
DROP TABLE DOC_RANK;
```

[05-window-functions.sql](/assets/dbms-9.0/time-series-sql/text-partition/05-window-functions.sql)

<a id="rows-bnf-ref"></a>

### Full BNF for OVER and ROWS {#rows-bnf}

{{< dbms_since "v9.0.0" >}}

In the Standard Edition, append OVER after a call to a supported aggregate function. Below, ε means
omission.
expression and aggregate_call are an ordinary expression and a supported aggregate call, including
COUNT(*).

```bnf
<window_aggregate> ::= <aggregate_call> "OVER" "("
                       <partition_opt> <order_opt> <rows_opt> ")"
<partition_opt> ::= ε | "PARTITION" "BY" <expression_list>
<order_opt> ::= ε | "ORDER" "BY" <sort_list>
<expression_list> ::= <expression> | <expression_list> "," <expression>
<sort_list> ::= <sort_item> | <sort_list> "," <sort_item>
<sort_item> ::= <expression> <direction_opt> <null_order_opt>
<direction_opt> ::= ε | "ASC" | "DESC"
<null_order_opt> ::= ε | "NULLS" "FIRST" | "NULLS" "LAST"
<rows_opt> ::= ε | "ROWS" <frame_bound>
             | "ROWS" "BETWEEN" <frame_bound> "AND" <frame_bound>
<frame_bound> ::= "UNBOUNDED" "PRECEDING"
                | <row_count> "PRECEDING"
                | "CURRENT" "ROW"
                | <row_count> "FOLLOWING"
                | "UNBOUNDED" "FOLLOWING"
<row_count> ::= <nonnegative_integer_constant_expression> | <integer_bind>
```

The syntax above is for `ROWS`. To include rows with equal sort keys together, use boundaries such as [`RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`](#peers90). A window `RANGE` cannot specify a numeric distance such as `2 PRECEDING`. For time-based matches from another input, see [WINDOW JOIN](/dbms/query/joins/window/).

- Both ends are inclusive. Specify the width with a nonnegative integer constant expression or an integer bind parameter. NULL, negative, noninteger, and row-dependent widths cause errors. The frame stops at partition boundaries, so it excludes other devices.
- A frame cannot start with UNBOUNDED FOLLOWING or end with UNBOUNDED PRECEDING. Reversing the bounds also causes an error.
- ROWS 2 PRECEDING is equivalent to ROWS BETWEEN 2 PRECEDING AND CURRENT ROW.
- The sort key combination for a ROWS frame must uniquely identify rows within a partition. Sorting the final SELECT cannot resolve ties inside the window. Add a secondary key inside the window when several rows share a timestamp.
- When ROWS is omitted, the frame accumulates from the start to the current row if there is an
  ORDER BY, and covers the whole partition if there is not.
  An explicit frame without ORDER BY allows only the whole partition or CURRENT ROW alone.
- COUNT over an empty frame is 0, while SUM, AVG, and others follow each aggregate's empty-input
  rule.
  In a SAMPLE result, FILL buckets are logical rows of the frame as well.
- Use these frames for SUM, AVG, MIN, MAX, COUNT, and supported selection aggregates. For LAG, LEAD, and SUBSAMPLE KEEP, check the supported arguments and frames for each function.

An ambiguous row order in a `ROWS` aggregate raises `ERR-02391`. The default running aggregate also
needs a unique order unless `NULLS FIRST` or `NULLS LAST` is explicit, in which case peers are
grouped. `RANK`, `DENSE_RANK` and `RANGE` allow ties.
[Resolve ties](/dbms/troubleshooting/tie-conflict/#row-order)

[Moving sums and averages by TEXT topic](/dbms/query/rows/#topic-rows)

### Aggregate window functions and the ROWS frame {#aggregate-window-functions-and-the-rows-frame}

{{< dbms_since "v9.0.0" >}}

Standard Edition supports OVER and ROWS frames for aggregates including SUM, AVG, MIN, MAX, and COUNT. Both `PARTITION BY` and `ORDER BY` accept multiple keys. Specify sort direction only in `ORDER BY`. In a ROWS frame, the ORDER BY combination must distinguish every row. Add a secondary key for tied timestamps.

```sql
SUM(value) OVER (
    PARTITION BY name ORDER BY time, id
    ROWS BETWEEN 2 PRECEDING AND CURRENT ROW
)
```

This expression sums the current and previous two rows with the same name. The frame is clipped at partition boundaries. Use UNBOUNDED PRECEDING, CURRENT ROW, N PRECEDING or FOLLOWING, and UNBOUNDED FOLLOWING where permitted for each frame position. N is a nonnegative integer. See [ROWS window frames](/dbms/query/rows/) for the full data and results of moving and running aggregates. [WINDOW JOIN](/dbms/query/joins/window/) covers time-based aggregation.

`ROWNUM()`, which numbers result rows, and `SERIESNUM()`, which derives consecutive range numbers,
are covered in [Window/Series Functions](/dbms/sql/functions/series/).

## Examples {#examples}

### Compare previous and next values with LAG and LEAD {#compare-previous-and-next-values-with-lag-and-lead}

#### Use window functions in SELECT expressions {#window-expressions}

{{< dbms_since "v9.0.0" >}}

In Machbase 9.0 Standard Edition, use `LAG` and `LEAD` directly in expressions in a regular SELECT
list. Subtract the preceding temperature to find the change, then apply `ABS` to measure its
magnitude.

Choose an unused table name. Run either the SQL below or the scripts once. Script 01 prepares the
table used by 02–07 and the error examples in 09. Script 10 drops it. Scripts 08 and 11 are
independent.

[Window expression lab](/assets/dbms/en/9.0/time-series-sql/window-expression/samples.zip) ·
[01-setup.sql](/assets/dbms-9.0/time-series-sql/window-expression/01-setup.sql) ·
[02-delta.sql](/assets/dbms-9.0/time-series-sql/window-expression/02-delta.sql) ·
[Expected results](/assets/dbms-9.0/time-series-sql/window-expression/expected.json)

```sql
CREATE TAG TABLE DOC_LAG_SENSOR (
    name  VARCHAR(32) PRIMARY KEY,
    time  DATETIME BASETIME,
    value DOUBLE SUMMARIZED
);

INSERT INTO DOC_LAG_SENSOR VALUES ('TEMP-01', TO_DATE('2024-01-02', 'YYYY-MM-DD'), 100);
INSERT INTO DOC_LAG_SENSOR VALUES ('TEMP-01', TO_DATE('2024-01-03', 'YYYY-MM-DD'), 110);
INSERT INTO DOC_LAG_SENSOR VALUES ('TEMP-01', TO_DATE('2024-01-04', 'YYYY-MM-DD'), 120);
EXEC TABLE_FLUSH(DOC_LAG_SENSOR);
```

##### Calculate changes using the previous and next readings {#calculate-changes-using-the-previous-and-next-readings}

```sql
SELECT name, time, value,
       value - LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS delta,
       ABS(value - LAG(value, 1) OVER (PARTITION BY name ORDER BY time)) AS distance
FROM DOC_LAG_SENSOR
ORDER BY name, time;

SELECT name, time, value,
       LEAD(value, 1) OVER (PARTITION BY name ORDER BY time) - value AS next_delta
FROM DOC_LAG_SENSOR
ORDER BY name, time;
```

Compare the results by time. `delta` subtracts the previous reading from the current one.
`next_delta` subtracts the current reading from the next one.

| name | time | value | delta | distance | next_delta |
|---|---|---:|---:|---:|---:|
| TEMP-01 | 2024-01-02 00:00:00 | 100 | NULL | NULL | 10 |
| TEMP-01 | 2024-01-03 00:00:00 | 110 | 10 | 10 | 10 |
| TEMP-01 | 2024-01-04 00:00:00 | 120 | 10 | 10 | NULL |

The first row has no previous value and the last has no next value. A drop from 110 to 105 gives −5
for `delta` and 5 for `distance`. For equal timestamps add a
[unique key](/dbms/troubleshooting/tie-conflict/#row-order) such as an ID to the window’s
`ORDER BY`.

##### Scalar functions and casts {#window-scalar}

```sql
SELECT name, time, value,
       ABS(LAG(value, 1) OVER (PARTITION BY name ORDER BY time)) AS prev_abs,
       ROUND(-LAG(value, 1) OVER (PARTITION BY name ORDER BY time) * 1.5, 1) AS scaled,
       CAST(LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS DOUBLE) AS prev_cast
FROM DOC_LAG_SENSOR
ORDER BY name, time;
```

The previous reading in row two is 100. Its absolute value is 100. Negating it, multiplying by 1.5
and rounding to one decimal place gives −150. Use `CAST` to convert the window result to another
type.

##### Ratio and percentage change {#window-ratio}

```sql
SELECT name, time, value,
       value / LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS ratio,
       ROUND((value - LAG(value, 1) OVER (PARTITION BY name ORDER BY time))
             / LAG(value, 1) OVER (PARTITION BY name ORDER BY time) * 100, 2) AS change_pct
FROM DOC_LAG_SENSOR
ORDER BY name, time;
```

| value | ratio | change_pct |
|---:|---:|---:|
| 100 | NULL | NULL |
| 110 | 1.1 | 10 |
| 120 | ≈ 1.090909 | 9.09 |

The ratio is the current value divided by the previous value. For the percentage change, divide the difference by the previous value and multiply by 100. Both calculations can raise `ERR-02061` if the previous value is zero. This example returns NULL for the percentage change when the previous value is zero or NULL.

```sql
SELECT name, time, value,
       CASE WHEN prev_value IS NULL OR prev_value = 0 THEN NULL
            ELSE ROUND((value - prev_value) / prev_value * 100, 2)
       END AS change_pct
FROM (
    SELECT name, time, value,
           LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS prev_value
    FROM DOC_LAG_SENSOR
) q
ORDER BY name, time;
```

##### Combine several window results in one expression {#window-combine}

```sql
SELECT name, time, value,
       LAG(value, 1) OVER (PARTITION BY name ORDER BY time)
       + LEAD(value, 1) OVER (PARTITION BY name ORDER BY time) AS neighbor_sum
FROM DOC_LAG_SENSOR
ORDER BY name, time;
```

Only row two has both neighbors and yields `100 + 120 = 220`. Each other row has one NULL neighbor,
so the sum is NULL.

[03-scalar.sql](/assets/dbms-9.0/time-series-sql/window-expression/03-scalar.sql) ·
[04-ratio.sql](/assets/dbms-9.0/time-series-sql/window-expression/04-ratio.sql) ·
[05-multiple.sql](/assets/dbms-9.0/time-series-sql/window-expression/05-multiple.sql)

#### Where window functions can appear {#window-expression-scope}

Use the results of supported standalone `LAG`, `LEAD`, `ROW_NUMBER`, `RANK`, `DENSE_RANK`, `NTILE`,
`FIRST_VALUE`, `LAST_VALUE` and aggregate windows in arithmetic, unary signs, `CAST` and scalar
functions. Each function’s argument and frame rules still apply.

```sql
SELECT name, time, value,
       ROW_NUMBER() OVER (PARTITION BY name ORDER BY time) - 1 AS row_index,
       value - FIRST_VALUE(value) OVER (PARTITION BY name ORDER BY time) AS since_first
FROM DOC_LAG_SENSOR
ORDER BY name, time;
```

`row_index` is 0, 1, 2. The differences from the first reading (`since_first`) are 0, 10, 20. See
also [deviation from a moving average](/dbms/query/rows/#window-deviation).

| Context | How to use the window result |
|---|---|
| `SELECT` | Combine independent window results in one expression. |
| `WHERE`, `JOIN ON`, `GROUP BY`, `HAVING` | Compute the window in a subquery before using its result here. |
| Final `ORDER BY` | Refer to the output alias or position. A direct window call raises `ERR-02351`. |
| Window argument, partition key or sort key | Nested windows are invalid. |
| Ordinary aggregate argument | `SUM(LAG(...) OVER (...))` raises `ERR-02239`. Aggregate in an outer SELECT. |

[09-errors.sql](/assets/dbms-9.0/time-series-sql/window-expression/09-errors.sql)

#### Choose input and displayed rows {#window-output}

[06-filter.sql](/assets/dbms-9.0/time-series-sql/window-expression/06-filter.sql)

To display results starting January 3, excluding January 2 with `WHERE` at the same query level gives a NULL change for January 3. Calculate with January 2 included and filter the dates in an outer query to get a change of 10.

```sql
SELECT name, time, value,
       value - LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS delta
FROM DOC_LAG_SENSOR
WHERE time >= TO_DATE('2024-01-03', 'YYYY-MM-DD')
ORDER BY name, time;

SELECT name, time, value, delta
FROM (
    SELECT name, time, value,
           value - LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS delta
    FROM DOC_LAG_SENSOR
) q
WHERE time >= TO_DATE('2024-01-03', 'YYYY-MM-DD')
ORDER BY name, time;
```

To show the largest changes first, replace the final clause of the first change query with
`ORDER BY delta DESC NULLS LAST, name, time`. Keep `ORDER BY time` inside the window to select the
preceding reading chronologically.
[Input and display ranges](/dbms/query/rows/#filter-scope)

#### Get the same results on earlier versions {#window-compatible}

Earlier versions that cannot use a window result directly in an expression may raise `ERR-02351`. To perform arithmetic with `LAG` and `LEAD` there, calculate the window results in a subquery first and perform the arithmetic in the outer `SELECT`. The following query returns the same `delta` and `distance` as above.

[07-compatible.sql](/assets/dbms-9.0/time-series-sql/window-expression/07-compatible.sql)

```sql
SELECT name, time, value,
       value - prev_value AS delta, ABS(value - prev_value) AS distance
FROM (
    SELECT name, time, value,
           LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS prev_value
    FROM DOC_LAG_SENSOR
) q
ORDER BY name, time;
```

To display both neighboring readings, compute them together as follows.

In the subquery, `PARTITION BY name` separates sensors and `ORDER BY time` orders their readings.
The outer query subtracts `prev_value` from the current value.

```sql
SELECT name, time, value, prev_value, next_value,
       value - prev_value AS delta
FROM (
    SELECT name, time, value,
           LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS prev_value,
           LEAD(value, 1) OVER (PARTITION BY name ORDER BY time) AS next_value
    FROM DOC_LAG_SENSOR
    WHERE name = 'TEMP-01'
      AND time >= TO_DATE('2024-01-01', 'YYYY-MM-DD')
) q
ORDER BY name, time;
```

| name | time | value | prev_value | next_value | delta |
|---|---|---:|---:|---:|---:|
| TEMP-01 | 2024-01-02 00:00:00 | 100 | NULL | 110 | NULL |
| TEMP-01 | 2024-01-03 00:00:00 | 110 | 100 | 120 | 10 |
| TEMP-01 | 2024-01-04 00:00:00 | 120 | 110 | NULL | 10 |

The first row has no previous reading, so both `prev_value` and `delta` are NULL.
The second row has a change of `110 - 100 = 10`. The last row has no next reading, so `next_value` is NULL.

Rows excluded by the inner `WHERE` cannot participate in the comparison. To compute the change
for the first displayed row, extend the inner time range to include the preceding reading and
apply the display range in the outer query.

Drop the example table when finished.

[10-cleanup.sql](/assets/dbms-9.0/time-series-sql/window-expression/10-cleanup.sql)

```sql
DROP TABLE DOC_LAG_SENSOR;
```

<a id="mqtt-lag-ref"></a>
<a id="mqtt-lag-ref-2"></a>
<a id="mqtt-lag-ref-3"></a>

### Calculate changes per MQTT topic {#mqtt-lag}

Temperature readings arrive alternately from two production lines. Group by `topic` and use `seq` to
find each preceding temperature.

```sql
CREATE LOG TABLE DOC_MQTT (seq INTEGER, topic TEXT, reading DOUBLE);
INSERT INTO DOC_MQTT VALUES (1, 'factory/line01/motor/temperature', 25);
INSERT INTO DOC_MQTT VALUES (2, 'factory/line02/motor/temperature', 80);
INSERT INTO DOC_MQTT VALUES (3, 'factory/line01/motor/temperature', 27);
INSERT INTO DOC_MQTT VALUES (4, 'factory/line02/motor/temperature', 85);

SELECT seq, topic, reading,
       LAG(reading, 1) OVER (PARTITION BY topic ORDER BY seq) AS prev_value
FROM DOC_MQTT
ORDER BY seq;
```

[08-mqtt.sql](/assets/dbms-9.0/time-series-sql/window-expression/08-mqtt.sql)

```sql
SELECT seq, topic, reading,
       reading - LAG(reading, 1) OVER (PARTITION BY topic ORDER BY seq) AS diff
FROM DOC_MQTT
ORDER BY seq;
```

The direct calculation gives NULL, NULL, 2 and 5 for `diff`. The following subquery version also
displays the previous reading.

```sql
SELECT seq, topic, reading, prev_value, reading - prev_value AS diff
FROM (
    SELECT seq, topic, reading,
           LAG(reading, 1) OVER (PARTITION BY topic ORDER BY seq) AS prev_value
    FROM DOC_MQTT
) Q
ORDER BY seq;
```

| seq | topic | reading | prev_value | diff |
|---:|---|---:|---:|---:|
| 1 | factory/line01/motor/temperature | 25 | NULL | NULL |
| 2 | factory/line02/motor/temperature | 80 | NULL | NULL |
| 3 | factory/line01/motor/temperature | 27 | 25 | 2 |
| 4 | factory/line02/motor/temperature | 85 | 80 | 5 |

```sql
DROP TABLE DOC_MQTT;
```

[03-mqtt.sql](/assets/dbms-9.0/time-series-sql/text-partition/03-mqtt.sql)

### Compare previous aggregate values {#compare-previous-aggregate-values}

Aggregate tag time intervals first, then compare aggregate changes.
This example assumes `sensor_tag` has an hourly ROLLUP available.

```sql
SELECT name, bucket, avg_val,
       LAG(avg_val, 1) OVER (PARTITION BY name ORDER BY bucket) AS prev_avg
  FROM (
      SELECT name,
             rollup('hour', 1, time) AS bucket,
             AVG(value)              AS avg_val
        FROM sensor_tag
       WHERE time BETWEEN TO_DATE('2024-01-01', 'YYYY-MM-DD')
                      AND TO_DATE('2024-07-01', 'YYYY-MM-DD')
       GROUP BY name, bucket
  ) t
 ORDER BY name, bucket;
```

This compares each interval average to the preceding interval average.
It does not calculate a moving average or cumulative total. Empty
intervals are not filled automatically.

<a id="total-counts-running-sums-and-memory-use-ref"></a>

## Total counts, running sums, and memory use {#total-counts-running-sums-and-memory-use}

### Total counts and running sums {#window-aggregate}

{{< dbms_since "v9.0.0" >}}

Use `COUNT(*) OVER ()` for the total number of rows or
`COUNT(*) OVER (PARTITION BY sensor)` for the number of rows per sensor.
Adding `ORDER BY` inside the window without specifying a frame changes the
result to a running count. To sort only the output, put `ORDER BY` at the end
of the SELECT statement.

| Goal | Window function |
|---|---|
| Total per sensor | `SUM(v) OVER (PARTITION BY sensor)` |
| Running sum per sensor | `SUM(v) OVER (PARTITION BY sensor ORDER BY tick, id)` |
| Sum of the current and previous rows | `SUM(v) OVER (PARTITION BY sensor ORDER BY tick, id ROWS 1 PRECEDING)` |

In Machbase 9.0 Standard Edition the aggregate and frame determine how each result is computed.

| Aggregate and frame | How Machbase computes the result |
|---|---|
| `COUNT(*)` or `COUNT(expr)` over the entire partition | Counts once per partition. `COUNT(expr)` skips NULLs. |
| Numeric `SUM` from `UNBOUNDED PRECEDING` to `CURRENT ROW` | Adds only values that enter the frame. This also applies to the default running sum. |
| Moving frames and other ordinary aggregates | Reads the frame for each output row. `ROWS 99 PRECEDING` reads up to 100 rows, including the current row. |

`COUNT(DISTINCT expr)` and `WITH PROVENANCE` can require repeated frame scans. SUM over JSON values
does not use the incremental numeric calculation above.

### Compare reading counts and running sums by sensor {#sensor-counts}

[Window aggregate lab](/assets/dbms/en/9.0/time-series-sql/window-aggregate/samples.zip) ·
[01-setup.sql](/assets/dbms-9.0/time-series-sql/window-aggregate/01-setup.sql) ·
[04-rows-range.sql](/assets/dbms-9.0/time-series-sql/window-aggregate/04-rows-range.sql) ·
[07-cleanup.sql](/assets/dbms-9.0/time-series-sql/window-aggregate/07-cleanup.sql)

The next example partitions six rows by `sensor`, a `TEXT` key. Count rows and non-NULL readings for each sensor, then compare row-by-row and timestamp-based running sums.

Choose an unused table name. Run the SQL below in order or use scripts 01, 04 and 07. Optional
scripts 02 and 03 show counts and running sums separately before cleanup.

```sql
CREATE LOG TABLE DOC_WIN4718 (id INTEGER, sensor TEXT, tick INTEGER, v INTEGER);
INSERT INTO DOC_WIN4718 VALUES (1, 'A', 1, 5);
INSERT INTO DOC_WIN4718 VALUES (2, 'A', 2, 7);
INSERT INTO DOC_WIN4718 VALUES (3, 'A', 2, 3);
INSERT INTO DOC_WIN4718 VALUES (4, 'A', 3, NULL);
INSERT INTO DOC_WIN4718 VALUES (5, 'B', 1, NULL);
INSERT INTO DOC_WIN4718 VALUES (6, 'B', 2, 9);

SELECT id,
       COUNT(*) OVER () AS total_rows,
       COUNT(*) OVER (PARTITION BY sensor) AS n_rows,
       COUNT(v) OVER (PARTITION BY sensor) AS n_values,
       SUM(v) OVER (PARTITION BY sensor ORDER BY tick, id
                    ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS by_row,
       SUM(v) OVER (PARTITION BY sensor ORDER BY tick
                    RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS by_tick
FROM DOC_WIN4718
ORDER BY id;
```

| id | total_rows | n_rows | n_values | by_row | by_tick |
|---:|---:|---:|---:|---:|---:|
| 1 | 6 | 4 | 3 | 5 | 5 |
| 2 | 6 | 4 | 3 | 12 | 15 |
| 3 | 6 | 4 | 3 | 15 | 15 |
| 4 | 6 | 4 | 3 | 15 | 15 |
| 5 | 6 | 2 | 1 | NULL | NULL |
| 6 | 6 | 2 | 1 | 9 | 9 |

Rows 2 and 3 for sensor A have the same `tick`. With `ROWS`, `id` breaks the tie,
so the sum at row 2 is 12. With `RANGE`, both readings at that time contribute
to the sum of 15 on both rows. The sum starts over for sensor B and stays NULL
until the first non-NULL reading.

One of A’s four readings is NULL. This gives `n_rows` = 4 and `n_values` = 3. Row 4 adds no value,
so the running sum stays at 15.

```sql
DROP TABLE DOC_WIN4718;
```

[Which rows to aggregate and which to display](/dbms/query/rows/#filter-scope) ·
[Measure window processing time](/dbms/operations/tuning/performance-query-tuning/#window-timing)

### Sorting and memory use {#sorting-and-memory-use}

Long TEXT keys are stored for each row, even when repeated. Many rows or long keys can exceed
`MAX_QPX_MEM` even with few partitions.
[Reduce memory use](/dbms/operations/tuning/performance-query-tuning/#text-window-memory)

Window calculations require grouping, sorting, and retaining previous/next
values. Reduce target rows with time/tag predicates. For long-term trends,
apply comparisons to aggregates to process fewer rows.

Use `LAG`/`LEAD` in SELECT result expressions. Do not call them directly in
`WHERE`, `HAVING`, `GROUP BY`, `ORDER BY`, or JOIN `ON`. To filter computed values,
reference inline-view result columns from an outer SELECT.

## Related documentation {#related-documentation}

- [Window/Series Functions](/dbms/sql/functions/series/) — `ROWNUM()` and `SERIESNUM()`
- [PIVOT Syntax](/dbms/sql/syntax/pivot-syntax/) — Convert rows to columns
- [SERIES BY Syntax](/dbms/sql/syntax/series-syntax/) — Extract consecutive groups

## Place NULLs last {#place-nulls-last}

{{< dbms_since "v9.0.0" >}}

The row without a priority gets rank 2. Ordering inside OVER assigns ranks. Use an outer ORDER BY to
guarantee display order.

```sql
SELECT id, ROW_NUMBER() OVER (ORDER BY priority NULLS LAST, id) AS rn
FROM (SELECT 1 AS id, 10 AS priority UNION ALL SELECT 2, CAST(NULL AS INTEGER)) s;
```

## NULL peers and window frames {#peers90}

{{< dbms_since "v9.0.0" >}} Standard Edition

Use the [ordering example](/dbms/sql/syntax/select-syntax/#order90). The window visits 3, 5, 2, 1 and 4, while the outer query displays rows by id.

```sql
SELECT id, ROW_NUMBER() OVER (ORDER BY v NULLS LAST, id) AS rn
FROM MB90_Q45S ORDER BY id;
SELECT id, RANK() OVER (ORDER BY v NULLS LAST) AS r,
       DENSE_RANK() OVER (ORDER BY v NULLS LAST) AS d
FROM MB90_Q45S ORDER BY id;
```

Rows with id 1 and 4 both have a NULL value. ROW_NUMBER uses the secondary key to assign them 4 and 5. RANK and DENSE_RANK use only v, so both rows have rank 4.

```sql
SELECT id, LAG(id) OVER (ORDER BY v NULLS LAST, id) AS p,
       LEAD(id) OVER (ORDER BY v NULLS LAST, id) AS n
FROM MB90_Q45S ORDER BY id;
SELECT id, FIRST_VALUE(id) OVER (ORDER BY v NULLS LAST, id) AS f,
       LAST_VALUE(id) OVER (ORDER BY v NULLS LAST, id) AS l
FROM MB90_Q45S ORDER BY id;
```

LAG and LEAD move one row by default. ID 3 has no previous row, and ID 4 has no next row. FIRST_VALUE returns 3. LAST_VALUE returns the ID of each row at the end of its current frame.

```sql
SELECT id, SUM(id) OVER (
    ORDER BY v NULLS LAST
    RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
) AS total FROM MB90_Q45S ORDER BY id;
SELECT id, SUM(id) OVER (
    ORDER BY v NULLS LAST, id
    ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
) AS total FROM MB90_Q45S ORDER BY id;
```

| id | RANGE | ROWS |
|---|---|---|
| 1 | 15 | 11 |
| 2 | 10 | 10 |
| 3 | 3 | 3 |
| 4 | 15 | 15 |
| 5 | 8 | 8 |

RANGE includes peers together. The ROWS frame at id 1 has yet to include id 4.
