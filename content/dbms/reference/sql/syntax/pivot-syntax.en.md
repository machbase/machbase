---
type: docs
title: 'PIVOT'
weight: 70
toc: true
aliases:
  - /dbms-8.9/reference/sql/syntax/pivot-syntax/
---

{{< dbms_since "v8.5.0" >}}

PIVOT converts row-oriented data into columns. Use it to rearrange GROUP BY aggregate results into
readable reports.

> PIVOT is supported from Machbase 5.6.

## Syntax

{{< dbms_since "v8.9.0" >}} A single aggregate with a static IN list is available from the 8.5 series. The 8.9 series adds multiple aggregates, aliases, explicit GROUP BY and IN (SELECT ...).

```sql
SELECT *
  FROM (inline_view)
 PIVOT (aggregate_expr [AS agg_alias] [, ...]
        FOR category_col IN ('val1' AS col1, 'val2' AS col2, ...)
        [GROUP BY group_expr, ...])
[WHERE ...]
```

- When an explicit GROUP BY is omitted, the groups are formed from the input columns other than the aggregate arguments and the FOR keys.
- `FOR category_col IN (...)`: states the pivot column and the list of values to turn into columns.
- Several aggregates form columns in the order of the IN keys and then of the aggregate expressions, using the name `IN-alias_aggregate-alias`.
- When an explicit GROUP BY is present, only those expressions are used as group keys.
- IN can also take a SELECT returning a single column, and the result schema is fixed at prepare time.
  To add a new key as a result column, prepare again.
- An empty COUNT cell of an existing group is 0. A duplicate IN key is ERR-02385.

For complete runnable examples of several aggregates, aggregate result expressions, dynamic columns,
and group composition, see
[13.8 Comparing Time Series with PIVOT](../../../../time-series-sql/pivot/).

### Full PIVOT BNF {#pivot-bnf}

{{< dbms_since "v8.9.0" >}}

Below, ε means omission, and expression_list is one or more SQL expressions separated by commas.

```bnf
<pivot_clause> ::= "PIVOT" "(" <cell_list> "FOR" <column>
                   "IN" "(" <palette> ")" <group_opt> ")"
<cell_list> ::= <cell> | <cell_list> "," <cell>
<cell> ::= <aggregate_expression> <alias_opt>
<alias_opt> ::= ε | "AS" <alias>
<palette> ::= <pivot_values> | <single_column_select>
<pivot_values> ::= <pivot_value> | <pivot_values> "," <pivot_value>
<pivot_value> ::= <constant_expression> <alias_opt>
<group_opt> ::= ε | "GROUP" "BY" <expression_list>
```

Specify an aggregate expression, or a scalar expression over an aggregate result, as a cell. Do not
put OVER or SUBSAMPLE inside a cell. Columns are formed in the order of the aggregate expressions
within the order of the IN keys. An explicit GROUP BY uses only those keys; when omitted, the input
columns other than the FOR key and the aggregate arguments are the implicit group keys.
A dynamic IN SELECT returns a single column and settles the schema at prepare time, so it takes no
binds.
Re-executing the same prepared statement keeps the column layout. New columns need a re-prepare, and
a stored VIEW needs redefining.
An empty IN, duplicate keys, and duplicate column names are errors. SQL NULL and the string 'NULL'
are different keys.
A dynamic IN returning JSON, ARRAY, or VECTOR is rejected; extract a supported scalar first.
An empty COUNT cell in a group that exists is 0. When a whole PIVOT row is unmatched in an OUTER
JOIN, it is NULL.

## Examples

### Pivoting Sensor Aggregates into Columns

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

### Concise Alternative to CASE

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

### PIVOT with TAG Tables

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

## Constraints

- PIVOT requires an inline view (subquery).
- When GROUP BY is omitted, input columns other than the aggregate arguments and FOR key form the implicit group keys.
- IN accepts a static list or a SELECT returning one column. A dynamic list fixes the result schema at prepare time.

## Related Documentation

- [SELECT Hint Syntax](../select-hint-syntax/) — Syntax and examples for SELECT hints
