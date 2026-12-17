---
type: docs
title: 'window function / OVER'
weight: 80
toc: true
aliases:
  - /dbms-9.0/reference/sql/syntax/window-function-over-syntax/
---

{{< dbms_since >}}

Machbase `LAG()` and `LEAD()` reference earlier or later row values in query
results. For example, compare sensor measurements in time order to calculate
changes from the previous reading. Unlike GROUP BY aggregates, they do
not collapse multiple rows into one.

## Syntax

```sql
LAG(value_expression, offset) OVER (
    [PARTITION BY partition_expression]
    [ORDER BY order_expression]
)

LEAD(value_expression, offset) OVER (
    [PARTITION BY partition_expression]
    [ORDER BY order_expression]
)
```

| Element | Description |
|------|------|
| `value_expression` | Value from an earlier or later row |
| `offset` | Row distance from the current row; integer at least 1 |
| `PARTITION BY` | One expression grouping rows; omitted means one group for all results |
| `ORDER BY` | One expression ordering comparisons within each group |

OVER is required, but PARTITION BY and ORDER BY inside it are optional.
Specify an order such as `ORDER BY time` for chronological comparisons.
That expression alone does not order ties. To guarantee final output
order, also put ORDER BY at the end of SELECT.

### Partition by a TEXT value {#text-partition}

{{< dbms_since "v9.0.0" >}}

In Machbase 9.0 Standard Edition, `PARTITION BY` accepts a TEXT column or an expression returning
TEXT. It compares the length and every byte, so even topics differing only in their last character
form separate partitions. Cluster Edition does not support `OVER`.

[Download all examples](/assets/dbms-9.0/time-series-sql/text-partition/samples.zip) ·
[01-basic.sql](/assets/dbms-9.0/time-series-sql/text-partition/01-basic.sql) ·
[02-cast-comparison.sql](/assets/dbms-9.0/time-series-sql/text-partition/02-cast-comparison.sql)

#### Find the preceding row in each topic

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

#### Separate partitioning from ordering

| Clause | TEXT | Purpose |
|---|---|---|
| `PARTITION BY topic` | Yes | Group rows by topic. |
| `OVER (ORDER BY topic)` | No | A TEXT sort key inside the window raises `ERR-02353`. |
| `ORDER BY topic, id` | Yes | Sort the final result at the end of SELECT. |

```sql
SELECT id, topic,
       LAG(id, 1) OVER (PARTITION BY topic ORDER BY id) AS prev_id
FROM DOC_TOPIC
ORDER BY topic, id;
```

The inner `ORDER BY id` determines the preceding row. The final sort displays IDs 1, 3, 2, 4 without
changing their `prev_id` values.

#### VARCHAR casts and compatibility with earlier versions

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
<summary>Earlier versions · topics up to 80 bytes</summary>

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

#### Partition by device and topic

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

#### Check unsupported keys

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

## Supported Window Functions

<a id="이동-참조-함수"></a>

| Function | Description |
|------|------|
| `LAG(value, n)` | Value n rows before the current row in the same group |
| `LEAD(value, n)` | Value n rows after the current row in the same group |

Returns NULL if the referenced row does not exist. `offset` counts rows,
not elapsed time. With irregular samples, the previous row is not
necessarily one second or one minute earlier.

<a id="순위-함수"></a>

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

Two rows tie for first in A. The next row receives 3 from `RANK` and 2 from `DENSE_RANK`.

```sql
DROP TABLE DOC_RANK;
```

[05-window-functions.sql](/assets/dbms-9.0/time-series-sql/text-partition/05-window-functions.sql)

<a id="집계-윈도우-함수"></a>

<a id="differences-from-other-dbms-window-syntax"></a>

See [Window/Series Functions](../../functions/series/) for `ROWNUM()`, which
numbers result rows, and `SERIESNUM()`, which numbers consecutive groups.

### Full BNF of OVER and ROWS {#rows-bnf}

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
<sort_item> ::= <expression> <direction_opt>
<direction_opt> ::= ε | "ASC" | "DESC"
<rows_opt> ::= ε | "ROWS" <frame_bound>
             | "ROWS" "BETWEEN" <frame_bound> "AND" <frame_bound>
<frame_bound> ::= "UNBOUNDED" "PRECEDING"
                | <row_count> "PRECEDING"
                | "CURRENT" "ROW"
                | <row_count> "FOLLOWING"
                | "UNBOUNDED" "FOLLOWING"
<row_count> ::= <nonnegative_integer_constant_expression> | <integer_bind>
```

- Both ends are inclusive. The width is a non-negative integer statement constant or an integer
  bind. NULL, a negative value, a non-integer, and a row-dependent width are errors. The frame is
  clipped at the partition boundary and never includes rows from another device.
- UNBOUNDED FOLLOWING cannot be the start and UNBOUNDED PRECEDING cannot be the end, and a reversed
  frame is an error.
- `ROWS 2 PRECEDING` is the same as `ROWS BETWEEN 2 PRECEDING AND CURRENT ROW`.
- For a ROWS frame, the combination of sort keys must be unique within the partition. Sorting in the
  final SELECT does not resolve an internal tie, and an internal tie is E_TIE_CONFLICT.
- When ROWS is omitted, the frame accumulates from the start to the current row if there is an
  ORDER BY, and covers the whole partition if there is not.
  An explicit frame without ORDER BY allows only the whole partition or CURRENT ROW alone.
- COUNT over an empty frame is 0, while SUM, AVG, and others follow each aggregate's empty-input
  rule.
  In a SAMPLE result, FILL buckets are logical rows of the frame as well.
- Use it with SUM, AVG, MIN, MAX, COUNT, and the supported selection aggregates. The per-function
  arguments and frame restrictions of LAG, LEAD, and the SUBSAMPLE KEEP functions follow their own
  contracts.

An ambiguous row order in a `ROWS` aggregate raises `ERR-02391`. The default running aggregate also
needs a unique order unless `NULLS FIRST` or `NULLS LAST` is explicit, in which case peers are
grouped. `RANK`, `DENSE_RANK` and `RANGE` allow ties.
[Resolve ties](../../../../troubleshooting/tie-conflict/#row-order)

[Moving sums and averages by TEXT topic](../../../../time-series-sql/rows/#topic-rows)

### Aggregate Window Functions and the ROWS Frame

{{< dbms_since "v9.0.0" >}}

In the Standard Edition you can use OVER and a ROWS frame with aggregates such as SUM, AVG, MIN,
MAX, and COUNT. PARTITION BY and ORDER BY can take several keys and sort directions.
For a ROWS frame, use ORDER BY to distinguish each row. Add a secondary key when
times coincide.

```sql
SUM(value) OVER (
    PARTITION BY name ORDER BY time, id
    ROWS BETWEEN 2 PRECEDING AND CURRENT ROW
)
```

This expression adds the current row and the two preceding rows within the same name. The frame is
clipped at the partition boundary.
Use UNBOUNDED PRECEDING, CURRENT ROW, N PRECEDING/FOLLOWING, and UNBOUNDED FOLLOWING in the
positions where each is allowed. N is an integer of 0 or more.
For the full data and the moving and cumulative aggregate results, see
[14.6 The ROWS Window Frame](../../../../time-series-sql/rows/).
Aggregation over a time range is covered in
[WINDOW JOIN](../../../../time-series-sql/joins/window/).

`ROWNUM()`, which numbers result rows, and `SERIESNUM()`, which derives consecutive range numbers,
are covered in [Window/Series Functions](../../functions/series/).

## Examples

### LAG / LEAD: Compare Previous and Next Values

#### Use window functions in SELECT expressions {#window-expressions}

{{< dbms_since "v9.0.0" >}}

In Machbase 9.0 Standard Edition, use `LAG` and `LEAD` directly in expressions in a regular SELECT
list. Subtract the preceding temperature to find the change, then apply `ABS` to measure its
magnitude.

Choose an unused table name. Run either the SQL below or the scripts once. Script 01 prepares the
table used by 02–07 and the error examples in 09. Script 10 drops it. Scripts 08 and 11 are
independent.

[Window expression lab](/assets/dbms-9.0/time-series-sql/window-expression/samples.zip) ·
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

##### Calculate changes using the previous and next readings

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
[unique key](../../../../troubleshooting/tie-conflict/#row-order) such as an ID to the window’s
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

The ratio divides the current value by the previous value. Percentage change divides their
difference by the previous value and multiplies by 100. A zero denominator can raise `ERR-02061`.
The next example returns NULL when the previous reading is zero or NULL.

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

##### Combine independent window results {#window-combine}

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
also [deviation from a moving average](../../../../time-series-sql/rows/#window-deviation).

| Context | How to use the result |
|---|---|
| `SELECT` | Combine independent window results in one expression. |
| `WHERE`, `JOIN ON`, `GROUP BY`, `HAVING` | Compute the window in a subquery before using its result here. |
| Final `ORDER BY` | Refer to the output alias or position. A direct window call raises `ERR-02351`. |
| Window argument, partition key or sort key | Nested windows are invalid. |
| Ordinary aggregate argument | `SUM(LAG(...) OVER (...))` raises `ERR-02239`. Aggregate in an outer SELECT. |

[09-errors.sql](/assets/dbms-9.0/time-series-sql/window-expression/09-errors.sql)

#### Choose input and displayed rows {#window-output}

[06-filter.sql](/assets/dbms-9.0/time-series-sql/window-expression/06-filter.sql)

Filtering out January 2 in the same query gives a NULL change on January 3. Calculate with January 2
included and filter in the outer query to retain a change of 10.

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
[Input and display ranges](../../../../time-series-sql/rows/#filter-scope)

#### Get the same results on earlier versions {#window-compatible}

Earlier versions can return `ERR-02351` for direct expressions. Compute the previous value in a
subquery and perform arithmetic in the outer SELECT to get the same `delta` and `distance`.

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

<a id="순위-함수-1"></a>
<a id="이동-평균"></a>
<a id="누적-합계"></a>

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

### Compare Previous Aggregate Values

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

## Performance Considerations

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
| Moving frame | Reads the frame for each output row. `ROWS 99 PRECEDING` reads up to 100 rows, including the current row. |

`COUNT(DISTINCT expr)` and `WITH PROVENANCE` can require repeated frame scans. SUM over JSON values
does not use the incremental numeric calculation above.

### Compare sensor counts and running sums {#sensor-counts}

[Window aggregate lab](/assets/dbms-9.0/time-series-sql/window-aggregate/samples.zip) ·
[01-setup.sql](/assets/dbms-9.0/time-series-sql/window-aggregate/01-setup.sql) ·
[04-rows-range.sql](/assets/dbms-9.0/time-series-sql/window-aggregate/04-rows-range.sql) ·
[07-cleanup.sql](/assets/dbms-9.0/time-series-sql/window-aggregate/07-cleanup.sql)

The query partitions six rows by `sensor`, a `TEXT` key.
For each sensor, it counts rows and non-NULL readings and compares running
sums by row and by measurement time.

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

[Which rows to aggregate and which to display](../../../../time-series-sql/rows/#filter-scope) ·
[Measure window processing time](../../../../performance-tuning/performance-query-tuning/#window-timing)

### Sorting and memory use

Long TEXT keys are stored for each row, even when repeated. Many rows or long keys can exceed
`MAX_QPX_MEM` even with few partitions.
[Reduce memory use](../../../../performance-tuning/performance-query-tuning/#text-window-memory)

Window calculations require grouping, sorting, and retaining previous/next
values. Reduce target rows with time/tag predicates. For long-term trends,
apply comparisons to aggregates to process fewer rows.

Use LAG/LEAD in SELECT result expressions. Do not call them directly in
WHERE, HAVING, GROUP BY, ORDER BY, or JOIN ON. To filter computed values,
reference inline-view result columns from an outer SELECT.

## Related Documentation

- [Window/Series Functions](../../functions/series/) — `ROWNUM()` and `SERIESNUM()`
- [PIVOT Syntax](../pivot-syntax/) — Convert rows to columns
- [SERIES BY Syntax](../series-syntax/) — Extract consecutive groups

## Rank missing values last

{{< dbms_since "v9.0.0" >}}

The row without a priority gets rank 2. Ordering inside OVER assigns ranks. Use an outer ORDER BY to
guarantee display order.

```sql
SELECT id, ROW_NUMBER() OVER (ORDER BY priority NULLS LAST, id) AS rn
FROM (SELECT 1 AS id, 10 AS priority UNION ALL SELECT 2, CAST(NULL AS INTEGER)) s;
```

## NULL peers and window frames {#peers90}

{{< dbms_since "v9.0.0" >}} Standard Edition

Use the [ordering example](../select-syntax/#order90). The window visits 3, 5, 2, 1 and 4, while the outer query displays rows by id.

```sql
SELECT id, ROW_NUMBER() OVER (ORDER BY v NULLS LAST, id) AS rn
FROM MB90_Q45S ORDER BY id;
SELECT id, RANK() OVER (ORDER BY v NULLS LAST) AS r,
       DENSE_RANK() OVER (ORDER BY v NULLS LAST) AS d
FROM MB90_Q45S ORDER BY id;
```

Rows 1 and 4 have NULL values. The secondary key gives them row numbers 4 and 5. RANK and DENSE_RANK
on v alone assign 4 to both.

```sql
SELECT id, LAG(id) OVER (ORDER BY v NULLS LAST, id) AS p,
       LEAD(id) OVER (ORDER BY v NULLS LAST, id) AS n
FROM MB90_Q45S ORDER BY id;
SELECT id, FIRST_VALUE(id) OVER (ORDER BY v NULLS LAST, id) AS f,
       LAST_VALUE(id) OVER (ORDER BY v NULLS LAST, id) AS l
FROM MB90_Q45S ORDER BY id;
```

LAG and LEAD default to one row. Row 3 has no predecessor and row 4 has no successor. FIRST_VALUE is
3. LAST_VALUE reads the end of the current frame, here the current id.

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
