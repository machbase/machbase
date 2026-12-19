---
type: dbms
title: Turn category totals into columns with PIVOT
weight: 70
toc: true
description: Choose the pivot axis and grouping columns. Distinguish COUNT of zero and SUM of NULL for an empty cell from a missing row after a join.
aliases:
  - /dbms/reference/sql/syntax/pivot-syntax/
  - /dbms-9.0/reference/sql/syntax/pivot-syntax/
---

{{< dbms_since "v8.5.0" >}}

To compare torque readings from several axes at the same time, select the timestamp, axis name, and reading in the inner `SELECT`. Then create a result column for each axis name.

| Decision | Torque comparison example |
|---|---|
| What defines a row | Measurement time `regtime` |
| What becomes a result column | Axis name specified by `FOR tagid` |
| Axes to compare and column order | `IN ('FRONT_AXIS_TORQUE', 'REAR_AXIS_TORQUE', …)` |
| Multiple readings for one axis and time | Sum with `SUM(dvalue)` or average with `AVG(dvalue)` |

> PIVOT is supported from Machbase 5.6.

## Syntax {#syntax}

{{< sql_syntax name="pivot" >}}

{{< dbms_since "v9.0.0" >}} The 8.5 series supports one aggregate and a fixed IN list. Multiple aggregates, aliases, explicit GROUP BY, and IN (SELECT ...) are available from 9.0.

```text
SELECT *
  FROM (inline_view)
 PIVOT (aggregate_expr [AS agg_alias] [, ...]
        FOR category_col IN ('val1' AS col1, 'val2' AS col2, ...)
        [GROUP BY group_expr, ...])
[WHERE ...]
```

- When an explicit GROUP BY is omitted, the groups are formed from the input columns other than the aggregate arguments and the FOR keys.
- `FOR category_col IN (...)` specifies the pivot column and the list of values to turn into columns.
- With multiple aggregates, the result columns follow IN key order and then aggregate expression order. Each name takes the form `IN_alias_aggregate_alias`.
- When an explicit GROUP BY is present, only those expressions are used as group keys.
- IN can also take a SELECT returning a single column, and the result schema is fixed at prepare time.
  To add a new key as a result column, prepare again.
- An empty COUNT cell of an existing group is 0. A duplicate IN key is ERR-02385.

For working examples with several aggregates, expressions over aggregates, dynamic columns, and grouping, see [Compare time series with PIVOT](/dbms/query/pivot/).

### Full PIVOT BNF {#pivot-bnf}

{{< dbms_since "v9.0.0" >}}

Below, ε means omission, and expression_list is one or more SQL expressions separated by commas.

```bnf
<pivot_clause> ::= "PIVOT" "(" <cell_list> "FOR" <column>
                   "IN" "(" <palette> ")" <group_opt> ")"
<cell_list> ::= <cell> | <cell_list> "," <cell>
<cell> ::= <aggregate_expression> <alias_opt>
<alias_opt> ::= ε | "AS" <alias> | <alias>
<palette> ::= <pivot_values> | <single_column_select>
<pivot_values> ::= <pivot_value> | <pivot_values> "," <pivot_value>
<pivot_value> ::= <constant_expression> <alias_opt>
<group_opt> ::= ε | "GROUP" "BY" <expression_list>
```

Specify an aggregate expression, or a scalar expression over an aggregate result, as a cell. Do not
put OVER or SUBSAMPLE inside a cell. Columns are formed in the order of the aggregate expressions
within the order of the IN keys. An explicit GROUP BY uses only those keys. When omitted, the input
columns other than the FOR key and the aggregate arguments are the implicit group keys.
A dynamic IN SELECT returns a single column and settles the schema at prepare time, so it takes no
binds.
Re-executing the same prepared statement keeps the column layout. New columns need a re-prepare, and
a stored VIEW needs redefining.
An empty IN, duplicate keys, and duplicate column names are errors. SQL NULL and the string 'NULL'
are different keys.
A dynamic IN returning JSON, ARRAY, or VECTOR is rejected. Extract a supported scalar first.
An empty COUNT cell in a group that exists is 0. When a whole PIVOT row is unmatched in an OUTER
JOIN, it is NULL.

## Examples {#examples}

### Distinguish empty cells from zero {#distinguish-empty-cells-from-zero}

Use `TS13_PIVOT` from the [multiple aggregate exercise](/dbms/query/pivot/#example-3). Selecting only `K` and `V` leaves no other grouping column, so the result is a single row.

```sql
SELECT * FROM (SELECT K, V FROM TS13_PIVOT)
PIVOT (
    SUM(V) AS TOTAL, COUNT(V) AS N
    FOR K IN (1 AS K1, 2 AS K2, 3 AS K3)
);
```

| K1_TOTAL | K1_N | K2_TOTAL | K2_N | K3_TOTAL | K3_N |
|---:|---:|---:|---:|---:|---:|
| 74 | 3 | 12 | 2 | NULL | 0 |

There are no values to add for `K3`, so the sum is NULL and the count is 0. A single measured zero would give a sum of 0 and a count of 1. If an outer join finds no matching PIVOT row, even the count column can be NULL.

### Pivoting sensor aggregates into columns {#pivoting-sensor-aggregates-into-columns}

Use the inner `WHERE` for the input time range and the outer `WHERE` to test the **aggregate results** for the front and rear axes. `BETWEEN` includes both endpoints, so this example includes readings at midnight the next day.

```sql
-- PIVOT with an inline view
SELECT * FROM (
    SELECT regtime, tagid, dvalue FROM result_d
     WHERE regtime BETWEEN TO_DATE('2024-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS')
                       AND TO_DATE('2024-01-02 00:00:00', 'YYYY-MM-DD HH24:MI:SS')
) PIVOT (
    SUM(dvalue) FOR tagid IN ('FRONT_AXIS_TORQUE', 'REAR_AXIS_TORQUE', 'HOIST_AXIS_TORQUE', 'SLIDE_AXIS_TORQUE')
)
WHERE FRONT_AXIS_TORQUE >= 40 AND REAR_AXIS_TORQUE >= 20;
```

### Concise alternative to CASE {#concise-alternative-to-case}

Both examples sum readings by sensor. If only SENSOR_B has a reading at a given time, the first example uses `ELSE 0` to add 0 for SENSOR_A, while the second returns NULL for the SENSOR_A sum. Keep this distinction in mind when separating missing values from measured zeros.

```sql
-- CASE without PIVOT
SELECT regtime,
       SUM(CASE WHEN tagid = 'SENSOR_A' THEN dvalue ELSE 0 END) AS sensor_a,
       SUM(CASE WHEN tagid = 'SENSOR_B' THEN dvalue ELSE 0 END) AS sensor_b
  FROM result_d
 GROUP BY regtime;

-- Concise PIVOT form
SELECT * FROM (
    SELECT regtime, tagid, dvalue FROM result_d
) PIVOT (SUM(dvalue) FOR tagid IN ('SENSOR_A', 'SENSOR_B'));
```

### Use PIVOT with a TAG table {#use-pivot-with-a-tag-table}

```sql
SELECT * FROM (
    SELECT name, time, value
      FROM sensor_tag
     WHERE time BETWEEN TO_DATE('2024-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS')
                    AND TO_DATE('2024-01-01 01:00:00', 'YYYY-MM-DD HH24:MI:SS')
) PIVOT (
    AVG(value) FOR name IN ('sensor-01', 'sensor-02', 'sensor-03')
);
```

## Constraints {#constraints}

- PIVOT requires an inline view (subquery).
- When GROUP BY is omitted, input columns other than the aggregate arguments and FOR key form the implicit group keys.
- IN accepts a static list or a SELECT returning one column. A dynamic list fixes the result schema at prepare time.

## Related documentation {#related-documentation}

- [SELECT hints](/dbms/sql/syntax/select-hint-syntax/) and examples of their syntax
