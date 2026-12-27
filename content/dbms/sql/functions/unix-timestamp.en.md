---
type: dbms
title: UNIX_TIMESTAMP
weight: 329
toc: true
hiddenNav: true
funcgroup: Dates and times
description: Get a Unix timestamp in seconds from a DATETIME value.
---

**Example for Machbase 9.0 Standard**

```sql
SELECT UNIX_TIMESTAMP(FROM_TIMESTAMP(1000000000));
```

**Result type for this input**  `UINTEGER`

**Expected result**  `1`

## Syntax and usage {#reference}

{{< dbms-cut >}}

Fractional seconds are discarded. The UINTEGER range is `0` to `4294967294` seconds. `4294967295` seconds is reserved for NULL. Higher whole seconds raise `ERR-02325`. DATETIME NULL returns NULL.

`UNIX_TIMESTAMP` converts a time to the number of seconds since January 1, 1970 at 00:00 UTC. `FROM_UNIXTIME` converts that integer to DATETIME.

A string without an offset is interpreted in **the current session time zone**. Midnight on `2001-01-01` is 978274800 in Seoul (UTC+09:00) and 978307200 in UTC. The transcript below uses Seoul time. See [Compare time zones](/dbms/query/time-zones/) for the difference.

```sql
UNIX_TIMESTAMP(datetime_value)
```

```sql
Mach> CREATE table unix_table (c1 int);
Created successfully.

Mach> INSERT INTO unix_table VALUES (UNIX_TIMESTAMP('2001-01-01'));
1 row(s) inserted.

Mach> SELECT * FROM unix_table;
C1
--------------
978274800
[1] row(s) selected.
```
