---
type: dbms-v2
title: ISNAN
weight: 250
toc: true
hiddenNav: true
funcgroup: Conditions and NULL
description: Test whether a calculation returned NaN. Check for SQL NULL separately.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT ISNAN(3.5);
```

**Result type for this input**  `SHORT`

**Expected result**  `0`

See also · [ISINF](/dbms-v2/sql/functions/isinf/)

## Syntax and usage {#reference}

{{< v2-cut >}}

`ISNAN` checks whether a calculation produced NaN, and `ISINF` checks for positive or negative infinity. Each returns 1 for a match, 0 otherwise, and NULL when the input is SQL NULL.

```sql
ISNAN(number)
ISINF(number)
```

### Prepare special values in Python {#prepare-special-values-in-python}

SQL does not accept `nan` or `inf` as literal values. In the [Python DB-API connection example](/dbms-v2/connect/python/#first-query), replace the first query with the following code. Indent it **inside** the `with closing(conn.cursor(...)) as cur:` block so the cursor is open. Run it once in a database with no table of the same name.

```python
cur.execute("CREATE LOG TABLE V2F_NAN_TEST (i1 DOUBLE, i2 DOUBLE, i3 INTEGER)")
rows = [
    (None, None, None),
    (float("nan"), float("inf"), 0),
    (1.0, 1.0, 1),
]
for row in rows:
    cur.execute("INSERT INTO V2F_NAN_TEST VALUES (?, ?, ?)", row)
```

### Compare the test results {#compare-the-test-results}

In the second row, `i1` is NaN, so `ISNAN(i1)` is 1. Because `i2` is infinite, `ISNAN(i2)` is 0 and `ISINF(i2)` is 1.

```sql
Mach> SELECT * FROM V2F_NAN_TEST;
I1                          I2                          I3
------------------------------------------------------------------------
1                           1                           1
nan                         inf                         0
NULL                        NULL                        NULL
[3] row(s) selected.


Mach> SELECT ISNAN(i1), ISNAN(i2), ISNAN(i3), i3 FROM V2F_NAN_TEST ;
ISNAN(i1)   ISNAN(i2)   ISNAN(i3)   i3
-----------------------------------------------------
0           0           0           1
1           0           0           0
NULL        NULL        NULL        NULL
[3] row(s) selected.

Mach> SELECT * FROM V2F_NAN_TEST WHERE ISNAN(i1) = 1;
I1                          I2                          I3
------------------------------------------------------------------------
nan                         inf                         0
[1] row(s) selected.
```

Compare the final two columns below. They should be 0 and 1, respectively.

```sql
SELECT ISNAN(i2), ISINF(i2) FROM V2F_NAN_TEST WHERE i3 = 0;
```

Drop only the practice table you created.

```sql
DROP TABLE V2F_NAN_TEST;
```
