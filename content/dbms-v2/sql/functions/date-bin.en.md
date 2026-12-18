---
type: dbms-v2
title: DATE_BIN
weight: 227
toc: true
hiddenNav: true
funcgroup: Dates and times
description: Choose an origin and find the start of the time bucket that contains an observation.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT DATE_BIN('hour', 2, TO_DATE('2026-01-01 10:07:23'), TO_DATE('2026-01-01 01:00:00'));
```

**Result type for this input**  `DATETIME`

**Expected result**  `2026-01-01 09:00:00`

## Syntax and usage {#reference}

{{< v2-cut >}}

Group DATETIME values into bins defined by a `time unit` and a `time range` relative to a reference time (`origin`).

```sql
DATE_BIN(field, count, source [, origin])
```

- With `origin` specified, buckets are calculated relative to that timestamp.
- Without `origin`, buckets are relative to `1970-01-01 00:00:00` in the server's local time zone.
- `count` must be an integer of at least 1.

To align buckets with local time zone boundaries as in `DATE_TRUNC()` or `ROLLUP()`, use the three-argument form without `origin`. To keep the same boundaries across server time zones, specify `origin` in the four-argument form.

For example, with a `UTC+09:00` server time zone, aligning to local boundaries previously
required a time zone-adjusted `origin` instead of `DATE_BIN(..., 0)`.
`DATE_BIN(field, count, source)` now provides the same effect.

```sql
Mach> CREATE LOG TABLE log (time DATETIME);
Created successfully.

Mach> INSERT INTO log VALUES (TO_DATE('2000-01-01 00:00:00'));
1 row(s) inserted.

Mach> INSERT INTO log VALUES (TO_DATE('2000-01-01 01:00:00'));
1 row(s) inserted.

Mach> INSERT INTO log VALUES (TO_DATE('2000-01-01 02:00:00'));
1 row(s) inserted.

Mach> INSERT INTO log VALUES (TO_DATE('2000-01-01 03:00:00'));
1 row(s) inserted.

Mach> INSERT INTO log VALUES (TO_DATE('2000-01-01 04:00:00'));
1 row(s) inserted.

Mach> SELECT TIME, DATE_BIN('hour', 2, time, TO_DATE('2020-01-01 00:00:00')) FROM log ORDER BY time;
TIME                            DATE_BIN('hour', 2, time, TO_DATE('2020-01-01 00:00:00'))
---------------------------------------------------------------------------------------------
2000-01-01 00:00:00 000:000:000 2000-01-01 00:00:00 000:000:000
2000-01-01 01:00:00 000:000:000 2000-01-01 00:00:00 000:000:000
2000-01-01 02:00:00 000:000:000 2000-01-01 02:00:00 000:000:000
2000-01-01 03:00:00 000:000:000 2000-01-01 02:00:00 000:000:000
2000-01-01 04:00:00 000:000:000 2000-01-01 04:00:00 000:000:000
[5] row(s) selected.
```

The following example aligns buckets to local time zone boundaries.

```sql
Mach> CREATE LOG TABLE t3521 (ts DATETIME);
Created successfully.

Mach> INSERT INTO t3521 VALUES (TO_DATE('2000-01-01 00:30:00'));
1 row(s) inserted.

Mach> INSERT INTO t3521 VALUES (TO_DATE('2000-01-01 02:59:59'));
1 row(s) inserted.

Mach> INSERT INTO t3521 VALUES (TO_DATE('2000-01-01 03:00:00'));
1 row(s) inserted.

Mach> INSERT INTO t3521 VALUES (TO_DATE('2000-01-01 08:00:00'));
1 row(s) inserted.

Mach> SELECT ts,
             DATE_BIN('hour', 3, ts) AS date_bin_3arg,
             DATE_TRUNC('hour', ts, 3) AS date_trunc_3arg
        FROM t3521
    ORDER BY ts;
ts                              date_bin_3arg                   date_trunc_3arg
----------------------------------------------------------------------------------------------------
2000-01-01 00:30:00 000:000:000 2000-01-01 00:00:00 000:000:000 2000-01-01 00:00:00 000:000:000
2000-01-01 02:59:59 000:000:000 2000-01-01 00:00:00 000:000:000 2000-01-01 00:00:00 000:000:000
2000-01-01 03:00:00 000:000:000 2000-01-01 03:00:00 000:000:000 2000-01-01 03:00:00 000:000:000
2000-01-01 08:00:00 000:000:000 2000-01-01 06:00:00 000:000:000 2000-01-01 06:00:00 000:000:000
[4] row(s) selected.
```

Allowed ranges by time unit are listed below.

* Nanosecond, microsecond, and millisecond units and abbreviations are available from 5.5.6.
* A week equals 7 days.

| Time Unit |
|----:|
|nanosecond (nsec)|
|microsecond (usec)|
|millisecond (msec)|
|second (sec)|
|minute (min)|
|hour|
|day|
|week|
|month|
|year|
