---
type: dbms-v2
title: TO_DATE_SAFE
weight: 317
toc: true
hiddenNav: true
funcgroup: Dates and times
description: Identify dates that cannot be converted when the input contains malformed dates.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT TO_DATE_SAFE('not-a-date');
```

**Result type for this input**  `DATETIME`

**Expected result**  `NULL`

## Syntax and usage {#reference}

{{< v2-cut >}}

Similar to TO_DATE(), but returns NULL without an error when conversion fails.

```sql
TO_DATE_SAFE(date_string [, format_string])
```

```sql
Mach> CREATE LOG TABLE date_table (ts DATETIME);
Created successfully.

Mach> INSERT INTO date_table VALUES (TO_DATE_SAFE('2016-01-01', 'YYYY-MM-DD'));
1 row(s) inserted.
Mach> INSERT INTO date_table VALUES (TO_DATE_SAFE('2016-01-02', 'YYYY'));
1 row(s) inserted.
Mach> INSERT INTO date_table VALUES (TO_DATE_SAFE('2016-12-32', 'YYYY-MM-DD'));
1 row(s) inserted.

Mach> SELECT ts FROM date_table;
ts
----------------------------------
NULL
NULL
2016-01-01 00:00:00 000:000:000
[3] row(s) selected.
```
