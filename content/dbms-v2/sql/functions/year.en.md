---
type: dbms-v2
title: YEAR
weight: 333
toc: true
hiddenNav: true
funcgroup: Dates and times
description: Extract the year from a measurement timestamp.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT YEAR(TO_DATE('2026-05-02'));
```

**Result type for this input**  `SHORT`

**Expected result**  `2026`

See also · [MONTH](/dbms-v2/sql/functions/month/) · [DAY](/dbms-v2/sql/functions/day/)

## Syntax and usage {#reference}

{{< v2-cut >}}

Extracts year, month, and day from a datetime column as integers.

```sql
YEAR(datetime_col)
MONTH(datetime_col)
DAY(datetime_col)
```

```sql
Mach> CREATE LOG TABLE extract_table(c1 DATETIME, c2 INTEGER);
Created successfully.

Mach> INSERT INTO extract_table VALUES (to_date('2001-01-01 12:30:00 000:000:000'), 1);
1 row(s) inserted.

Mach> SELECT YEAR(c1), MONTH(c1), DAY(c1) FROM extract_table;
year(c1)    month(c1)   day(c1)
----------------------------------------
2001        1           1
```
