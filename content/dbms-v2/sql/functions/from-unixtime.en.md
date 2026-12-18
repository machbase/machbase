---
type: dbms-v2
title: FROM_UNIXTIME
weight: 245
toc: true
hiddenNav: true
funcgroup: Dates and times
description: Convert a Unix timestamp in seconds to DATETIME.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT TO_TIMESTAMP(FROM_UNIXTIME(1));
```

**Result type for this input**  `LONG`

**Expected result**  `1000000000`

## Syntax and usage {#reference}

{{< v2-cut >}}

Converts a 32-bit UNIXTIME integer to datetime. (UNIX_TIMESTAMP converts datetime to a 32-bit
UNIXTIME integer.)

Dates and times below use UTC+09:00.

```sql
FROM_UNIXTIME(unix_timestamp_value)
```

```sql
Mach> SELECT FROM_UNIXTIME(315540671);
FROM_UNIXTIME(315540671)
----------------------------------
1980-01-01 11:11:11 000:000:000

Mach> SELECT FROM_UNIXTIME(UNIX_TIMESTAMP('2001-01-01'));
FROM_UNIXTIME(UNIX_TIMESTAMP('2001-01-01'))
------------------------------------------
2001-01-01 00:00:00 000:000:000
```
