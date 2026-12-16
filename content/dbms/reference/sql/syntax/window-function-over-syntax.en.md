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

### Partitioning by text {#text-partition}

For variable-length keys in PARTITION BY or ORDER BY with LAG and LEAD, use VARCHAR. A TEXT key
raises `ERR-02353`. All topic names in this example fit within 80 bytes.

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

The first row for each topic has NULL prev_id. Rows 3 and 4 refer to 1 and 2. Truncating keys with a
common prefix can merge unrelated partitions. Verify that the complete key fits or partition by a
unique topic identifier.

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
<a id="집계-윈도우-함수"></a>

### Differences from Other DBMS Window Syntax

Do not confuse the following syntax with Machbase LAG/LEAD:

- `ROW_NUMBER()`, `RANK()`, `DENSE_RANK()`, `FIRST_VALUE()`, and `LAST_VALUE()` are unsupported.
- Aggregate windows such as `SUM(...) OVER (...)` and `AVG(...) OVER (...)` are unsupported.
- ROWS/RANGE frames and boundaries such as UNBOUNDED PRECEDING and CURRENT ROW are unsupported.
- PARTITION BY and ORDER BY within OVER each accept only one expression.
  ASC/DESC after ORDER BY is also unsupported.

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
- The combination of sort keys inside OVER must be unique within the partition. Sorting in the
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

### Aggregate Window Functions and the ROWS Frame

{{< dbms_since "v9.0.0" >}}

In the Standard Edition you can use OVER and a ROWS frame with aggregates such as SUM, AVG, MIN,
MAX, and COUNT. PARTITION BY and ORDER BY can take several keys and sort directions.
The ORDER BY combination inside the window must distinguish rows uniquely; add a secondary key when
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

To use LAG and LEAD results in arithmetic, compute the window functions in a subquery first.
Perform the calculation in the outer SELECT. Subtracting directly in the same select list, as in
`value - LAG(...) OVER (...)`, raises `ERR-02351`.

This example shows the previous and next sensor readings and calculates the change (`delta`)
from the previous reading. If `DOC_LAG_SENSOR` already exists, use a new name throughout the example.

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

```sql
DROP TABLE DOC_LAG_SENSOR;
```

<a id="순위-함수-1"></a>
<a id="이동-평균"></a>
<a id="누적-합계"></a>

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
