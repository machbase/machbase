---
type: dbms-v2
title: TO_TIMESTAMP
weight: 326
toc: true
hiddenNav: true
funcgroup: Dates and times
description: Convert a DATETIME value to nanoseconds since the Unix epoch.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT TO_TIMESTAMP(FROM_TIMESTAMP(1000000000));
```

**Result type for this input**  `LONG`

**Expected result**  `1000000000`

One second is 1,000,000,000 nanoseconds. Compare this with [UNIX_TIMESTAMP](/dbms-v2/sql/functions/unix-timestamp/), which uses seconds.

## Syntax and usage {#reference}

{{< v2-cut >}}

Converts datetime to nanoseconds elapsed since 1970-01-01 00:00:00 UTC.

Dates and times below use UTC+09:00.

```sql
TO_TIMESTAMP(datetime_value)
```

```sql
Mach> create table datetime_tbl (c1 datetime);
Created successfully.

Mach> insert into datetime_tbl values ('2010-01-01 10:10:10');
1 row(s) inserted.

Mach> select to_timestamp(c1) from datetime_tbl;
to_timestamp(c1)
-----------------------
1262308210000000000
[1] row(s) selected.
```
