---
type: dbms
title: Row numbers and series numbers
weight: 20
toc: true
description: Compare a number that identifies one row with a series number shared by consecutive rows that satisfy a condition.
aliases:
  - /dbms/reference/sql/functions/series/
  - /dbms-9.0/reference/sql/functions/series/
---

The number of readings above a threshold can differ from the number of times a sensor exceeded it for a continuous period. See [SERIESNUM](/dbms/sql/functions/seriesnum/) for an example where two consecutive rows share a series number.

{{< dbms_since >}}

This page describes `ROWNUM()`, which numbers result rows, and `SERIESNUM()`, which identifies
contiguous intervals. `SERIES BY` analyzes intervals in ordered data where a condition holds
continuously. For functions such as `LAG()` and `LEAD()` that use `OVER`, see
[Window Function Syntax](/dbms/sql/syntax/window-function-over-syntax/).

For the moving and cumulative computation of an aggregate function, see
[the full OVER and ROWS syntax](/dbms/sql/syntax/window-function-over-syntax/#rows-bnf), and for whether
a source row is selected, see
[LTTB, MINMAX, M4, UNIFORM, CADENCE, and SDT](/dbms/sql/functions/subsample/).

## Quick reference {#quick-reference}

| Function | Syntax | Description |
|------|------|------|
| ROWNUM | `ROWNUM()` | Number SELECT result rows |
| SERIESNUM | `SERIESNUM()` | Returns the number of the contiguous interval containing the row. All rows in the interval share this number. |

---

## ROWNUM {#rownum}

Assigns sequential numbers to `SELECT` result rows. It can be used in subqueries and inline views.
Assign an alias in an inline view's select list so the outer query can reference it.

```sql
ROWNUM()
```

### Prepare four sample rows {#prepare-four-sample-rows}

To see why row numbers can change, create a LOG table whose insertion order differs from the order of the names.

```sql
CREATE LOG TABLE V2F_ROWS (c1 INTEGER, c2 DOUBLE, c3 VARCHAR(10));
INSERT INTO V2F_ROWS VALUES (1, 1.0, NULL);
INSERT INTO V2F_ROWS VALUES (2, 2.0, 'John');
INSERT INTO V2F_ROWS VALUES (3, 3.3, 'Sarah');
INSERT INTO V2F_ROWS VALUES (4, 4.3, 'Micheal');
```

### Allowed clauses {#allowed-clauses}

| Allowed | Not Allowed |
|-----------|----------|
| SELECT Target List, GROUP BY, ORDER BY | WHERE, HAVING |

To filter by row number in `WHERE`/`HAVING`, calculate `ROWNUM()` in an inline view and reference it
from the outer query.

```sql
-- Select only the first two rows
Mach> SELECT INNER_RANK, c3 AS NAME
        FROM (SELECT ROWNUM() AS INNER_RANK, * FROM V2F_ROWS)
       WHERE INNER_RANK < 3;
INNER_RANK           NAME
--------------------------
1                    Micheal
2                    Sarah
```

### Using ORDER BY {#using-order-by}

Place the query with `ORDER BY` in an inline view and call `ROWNUM()` in the outer `SELECT` to number
rows in sorted order.

```sql
Mach> SELECT ROWNUM(), c2 AS SORT, c3 AS NAME
        FROM (SELECT * FROM V2F_ROWS ORDER BY c3);
ROWNUM()    SORT    NAME
--------------------------
1           1       NULL
2           2       John
3           4.3     Micheal
4           3.3     Sarah
```

---

## SERIESNUM {#seriesnum}

Returns the series number for each record grouped by `SERIES BY`. Without `SERIES BY`, it always
returns 1. The return type is `BIGINT`.

```sql
SERIESNUM()
```

```sql
Mach> CREATE LOG TABLE V2F_SERIES_LOG (C1 INTEGER, C2 INTEGER);
Mach> INSERT INTO V2F_SERIES_LOG VALUES (0, 1);
Mach> INSERT INTO V2F_SERIES_LOG VALUES (1, 2);
Mach> INSERT INTO V2F_SERIES_LOG VALUES (2, 3);
Mach> INSERT INTO V2F_SERIES_LOG VALUES (3, 2);
Mach> INSERT INTO V2F_SERIES_LOG VALUES (4, 1);
Mach> INSERT INTO V2F_SERIES_LOG VALUES (5, 2);
Mach> INSERT INTO V2F_SERIES_LOG VALUES (6, 3);
Mach> INSERT INTO V2F_SERIES_LOG VALUES (7, 1);

-- Split contiguous intervals satisfying C2 > 1 into series
Mach> SELECT SERIESNUM(), C1, C2 FROM V2F_SERIES_LOG ORDER BY C1 SERIES BY C2 > 1;
SERIESNUM()  C1  C2
--------------------
1            1   2
1            2   3
1            3   2
2            5   2
2            6   3
[5] row(s) selected.
```

- `C1=1,2,3` (contiguous interval satisfying C2>1) → Series 1
- `C1=4` (C2=1, condition false) → Series boundary
- `C1=5,6` (contiguous interval satisfying C2>1) → Series 2

---

## SERIES BY overview {#series-by-overview}

`SERIES BY` works with `ORDER BY` to group consecutive rows satisfying a condition into a series.
Use `SERIESNUM()` to identify each series and aggregate functions to calculate interval statistics.

[Set up equipment and event samples](/assets/dbms/en/functions/sensors.sql) · [Contents and cleanup](/dbms/sql/functions/sample-data/#sensors)

To calculate statistics for each run, assign series numbers in the inner query and aggregate in the outer query. In the example below, the sample data sets `threshold` to 24. For readings of 20, 25, 27, 20, and 28 in time order, two runs exceed 24.

```sql
SELECT series_id, COUNT(*), AVG(value)
  FROM (
      SELECT value, SERIESNUM() AS series_id
        FROM V2F_SENSOR_LOG
       ORDER BY ts
       SERIES BY value > threshold
  )
 GROUP BY series_id
 ORDER BY series_id;
```

After completing the row and series number examples, drop only the tables you created.

```sql
DROP TABLE V2F_ROWS;
DROP TABLE V2F_SERIES_LOG;
```
