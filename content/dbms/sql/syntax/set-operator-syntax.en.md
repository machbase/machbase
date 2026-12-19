---
type: dbms
title: Combine query results with UNION ALL
weight: 60
toc: true
description: Combine SELECT results with the same column order, then use an outer query to remove duplicates and order the full result.
aliases:
  - /dbms/reference/sql/syntax/set-operator-syntax/
  - /dbms-9.0/reference/sql/syntax/set-operator-syntax/
---

{{< dbms_since "v8.5.0" >}}

Use `UNION ALL` to combine rows from several machines that report in the same format. It **appends the results vertically, matching columns by position and retaining duplicates**. To add columns from two tables side by side using the equipment ID, use a [JOIN](/dbms/sql/syntax/select-syntax/).

Ordinary SELECT statements support `UNION ALL`. They do not support `UNION`, `INTERSECT`, or `EXCEPT`. To connect the anchor and recursive terms of a [recursive CTE](/dbms/sql/syntax/cte-syntax/#recursive-cte), you can use either `UNION` or `UNION ALL`.

## UNION ALL {#union-all}

{{< sql_syntax name="union-all" >}}

Combines two query results without removing duplicates.

```text
select_stmt UNION ALL select_stmt
```

```sql
SELECT i1, i2 FROM table_1
UNION ALL
SELECT c1, c2 FROM table_2;
```

### Two rows containing the same value {#two-rows-containing-the-same-value}

{{< dbms_version_status "changed" "v9.0.0" >}}

Version 9.0 can also combine literal queries that omit `FROM`. In earlier releases, specify an input table for each SELECT.

```sql
SELECT 1 AS n UNION ALL SELECT 1 AS n;

SELECT DISTINCT n
FROM (SELECT 1 AS n UNION ALL SELECT 1 AS n);
```

The first query returns two rows with the value 1. The second eliminates the duplicate and returns one row. If you select multiple columns in a query using `DISTINCT`, it compares the entire combination of selected values.

## Requirements {#requirements}

Both `SELECT` statements must satisfy the following.

1. Both queries must return **the same number of columns**.
2. Corresponding columns must have **identical or compatible types**.

A violation returns an error.

### Type compatibility {#type-compatibility}

| Combination | Compatible | Result Type |
|------|-----------|-----------|
| Signed ↔ unsigned integer | X | Error |
| Integer ↔ floating-point | O | Floating-point |
| Character types of different lengths | O | Character types |
| IPv6 ↔ IPv4 | X | Error |

- Result column names come from the left query.

## Examples {#examples}

```sql
-- Combine data from two tables
SELECT id, name FROM active_devices
UNION ALL
SELECT id, name FROM inactive_devices;

-- Combine statistics from different periods
SELECT 'Q1' AS quarter, SUM(value) AS total FROM sales WHERE month BETWEEN 1 AND 3
UNION ALL
SELECT 'Q2' AS quarter, SUM(value) AS total FROM sales WHERE month BETWEEN 4 AND 6;

-- Combine three queries
SELECT name, time, value FROM sensor_a WHERE time > TO_DATE('2024-01-01', 'YYYY-MM-DD')
UNION ALL
SELECT name, time, value FROM sensor_b WHERE time > TO_DATE('2024-01-01', 'YYYY-MM-DD')
UNION ALL
SELECT name, time, value FROM sensor_c WHERE time > TO_DATE('2024-01-01', 'YYYY-MM-DD');
```

## Notes {#notes}

- `UNION ALL` retains duplicates. To remove them, wrap the result in a subquery and apply `DISTINCT` or `GROUP BY`.
- In 9.0, each query without `FROM` starts with one row before conditions are applied. See [How rows are counted](/dbms/sql/syntax/select-syntax/#select-without-from).
- Columns in the same position are combined even if their names differ. In an outer query, use the column names from the left SELECT.
- Result order is not guaranteed. For sorting, wrap the entire operation in an inline view and apply `ORDER BY` outside it.

```sql
-- When sorting is required
SELECT * FROM (
    SELECT id, name, time FROM log_a
    UNION ALL
    SELECT id, name, time FROM log_b
) ORDER BY time DESC;
```

## Related documentation {#related-documentation}

- [SELECT Syntax](/dbms/sql/syntax/select-syntax/) — Basic SELECT syntax
- [WITH / CTE Syntax](/dbms/sql/syntax/cte-syntax/) — UNION ALL in CTEs
- [VIEW Syntax](/dbms/sql/syntax/view-syntax/) — Views containing UNION ALL
