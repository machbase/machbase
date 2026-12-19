---
type: dbms
title: Identify consecutive runs with SERIES BY
weight: 90
toc: true
description: Find each period when pressure stayed above a threshold. All matching rows in a consecutive run share a single number.
aliases:
  - /dbms/reference/sql/syntax/series-syntax/
  - /dbms-9.0/reference/sql/syntax/series-syntax/
---

{{< dbms_since >}}

For example, apply `value > 1` to 2, 3, 2, 1, 2, 3. The first three and the last two readings form separate runs because the intervening 1 breaks the series. Filtering out that row in `WHERE` first can change the result because it removes the boundary.

## Syntax {#syntax}

{{< sql_syntax name="series" >}}

```text
SELECT ...
  FROM table_name
 [WHERE ...]
 ORDER BY col [ASC | DESC]
 SERIES BY condition_expr
```

- Without `ORDER BY`, rows are ordered by `_ARRIVAL_TIME`.
- Explicit `ORDER BY` is required with `GROUP BY` or on VOLATILE/LOOKUP tables without `_ARRIVAL_TIME`.
- Rows in one contiguous interval satisfying `SERIES BY` share the same `SERIESNUM()` value.

## Examples {#examples}

### Basic usage {#basic-usage}

Create the table once in an empty practice database. If `t1` exists, choose another name and use it consistently in the statements below and in the next example. Duplicate input changes the row count of each run.

```sql
CREATE LOG TABLE t1 (c1 INTEGER, c2 INTEGER);
INSERT INTO t1 VALUES (0, 1);
INSERT INTO t1 VALUES (1, 2);
INSERT INTO t1 VALUES (2, 3);
INSERT INTO t1 VALUES (3, 2);
INSERT INTO t1 VALUES (4, 1);
INSERT INTO t1 VALUES (5, 2);
INSERT INTO t1 VALUES (6, 3);
INSERT INTO t1 VALUES (7, 1);

SELECT c1, c2
  FROM t1
 ORDER BY c1
 SERIES BY c2 > 1;
```

Five rows remain. The row with C1 equal to 4 fails the condition and separates the runs.

```text
C1          C2
---------------------------
1           2
2           3
3           2
5           2
6           3
```

### Identifying intervals with SERIESNUM() {#identifying-intervals-with-seriesnum}

```sql
SELECT c1, c2, SERIESNUM() AS grp
  FROM t1
 ORDER BY c1
 SERIES BY c2 > 1;
```

C1 values 1 through 3 belong to series 1. Values 5 and 6 belong to series 2.

```text
C1          C2          GRP
-----------------------------------
1           2           1
2           3           1
3           2           1
5           2           2
6           3           2
```

### Contiguous intervals in TAG tables {#contiguous-intervals-in-tag-tables}

This example reads PRESSURE-01 observations in time order from a separate `tag` table. The inner query numbers the runs. The outer query aggregates the start time, end time, and maximum for each run. Keep observations that fall outside the condition in the input to the inner query.

```sql
-- Start/end timestamps and maximum for each contiguous interval above 100
SELECT MIN(time) AS start_time,
       MAX(time) AS end_time,
       MAX(value) AS peak_value,
       series_id
  FROM (
      SELECT time, value, SERIESNUM() AS series_id
        FROM tag
       WHERE name = 'PRESSURE-01'
         AND time >= TO_DATE('2024-01-01', 'YYYY-MM-DD')
       ORDER BY time
       SERIES BY value > 100.0
  )
 GROUP BY series_id
 ORDER BY series_id;
```

## Related documentation {#related-documentation}

- [SELECT hints](/dbms/sql/syntax/select-hint-syntax/) and examples of their syntax
- [Window functions and OVER](/dbms/sql/syntax/window-function-over-syntax/) explains how window analysis differs.
