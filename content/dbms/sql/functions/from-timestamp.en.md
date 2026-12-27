---
type: dbms
title: FROM_TIMESTAMP
weight: 244
toc: true
hiddenNav: true
funcgroup: Dates and times
description: Convert nanoseconds since the Unix epoch to DATETIME. Convert inputs in seconds to nanoseconds first.
---

**Example for Machbase 9.0 Standard**

```sql
SELECT TO_TIMESTAMP(FROM_TIMESTAMP(1000000000));
```

**Result type for this input**  `LONG`

**Expected result**  `1000000000`

## Syntax and usage {#reference}

{{< dbms-cut >}}

Supply **nanoseconds** since 1970-01-01 UTC in the range `0` to `9223372036854775807`. Exactly `-1` or SQL NULL gives DATETIME NULL. Other negative or out-of-range values raise `ERR-02247`.

Converts nanoseconds elapsed since 1970-01-01 00:00:00 UTC to datetime.

(TO_TIMESTAMP() converts datetime to nanoseconds elapsed since the same epoch.)

The epoch appears as 1970-01-01 09:00:00 in UTC+09:00.
Dates and times below use UTC+09:00.

```sql
FROM_TIMESTAMP(nanosecond_time_value)
```

```sql
Mach> SELECT FROM_TIMESTAMP(1562302560007248869);
FROM_TIMESTAMP(1562302560007248869)
--------------------------------------
2019-07-05 13:56:00 007:248:869
```

`SYSDATE` and `NOW` are DATETIME values representing the current time.
The example below converts the current time directly and after subtracting 1 millisecond (1,000,000
nanoseconds).

```sql
Mach> select sysdate, from_timestamp(sysdate);
sysdate                         from_timestamp(sysdate)
-------------------------------------------------------------------
2019-07-05 14:00:59 722:822:443 2019-07-05 14:00:59 722:822:443
[1] row(s) selected.

Mach> select sysdate, from_timestamp(sysdate-1000000);
sysdate                         from_timestamp(sysdate-1000000)
-------------------------------------------------------------------
2019-07-05 14:01:05 130:939:525 2019-07-05 14:01:05 129:939:525      -- Difference: 1 ms (1,000,000 ns)
[1] row(s) selected.
```
