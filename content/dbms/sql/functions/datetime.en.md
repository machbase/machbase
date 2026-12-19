---
type: dbms
title: Choose a date and time function
weight: 50
toc: true
description: Choose a function for parsing strings, converting Unix time, finding interval boundaries, or formatting output.
aliases:
  - /dbms/reference/sql/functions/datetime/
  - /dbms-9.0/reference/sql/functions/datetime/
---

| Input and task | Choice |
|---|---|
| Parse a string as DATETIME | [TO_DATE](/dbms/sql/functions/to-date/) |
| Convert Unix nanoseconds to DATETIME | [FROM_TIMESTAMP](/dbms/sql/functions/from-timestamp/) |
| Convert Unix seconds to DATETIME | [FROM_UNIXTIME](/dbms/sql/functions/from-unixtime/) |
| Time buckets with a specified origin | [DATE_BIN](/dbms/sql/functions/date-bin/) |
| Format a string for display | [TO_CHAR](/dbms/sql/functions/to-char/) |

{{< dbms_since >}}

Machbase `DATETIME` internally stores nanoseconds elapsed since 1970-01-01 00:00:00 UTC. Date/time
functions convert these values to readable formats or perform arithmetic.

[Set up date and time samples](/assets/dbms/en/functions/clocks.sql) · [Contents and cleanup](/dbms/sql/functions/sample-data/#clocks)

`V2F_UNIX_TABLE` starts empty. Run the INSERT only once. The output below uses UTC+09:00.

## Quick reference {#quick-reference}

| Function | Syntax | Description |
|------|------|------|
| SYSDATE / NOW | `SYSDATE`, `NOW` | Return current system time |
| [CURRENT_TIMESTAMP, LOCALTIME, UTC_DATE](#clocks) | `CURRENT_TIMESTAMP`, `LOCALTIME(3)`, `UTC_DATE()` | {{< dbms_since "v9.0.0" >}} Choose clock and region |
| [AT TIME ZONE](/dbms/query/time-zones/) | `expr AT TIME ZONE 'UTC'` | {{< dbms_since "v9.0.0" >}} Convert local times |
| TO_DATE | `TO_DATE(str [, fmt])` | Convert a string to DATETIME |
| TO_DATE_SAFE | `TO_DATE_SAFE(str [, fmt])` | Return NULL on conversion failure |
| TO_CHAR | `TO_CHAR(col [, fmt])` | Convert DATETIME to a string |
| ADD_TIME | `ADD_TIME(col, diff)` | Add/subtract date/time components |
| DATE_TRUNC | `DATE_TRUNC(unit, col [, count])` | Truncate to the specified unit |
| DATE_BIN | `DATE_BIN(unit, count, col [, origin])` | Bucket time relative to a specified origin |
| DAYOFWEEK | `DAYOFWEEK(col)` | Return weekday number (0=Sunday) |
| YEAR / MONTH / DAY | `YEAR(col)`, `MONTH(col)`, `DAY(col)` | Extract year, month, and day |
| FROM_UNIXTIME | `FROM_UNIXTIME(unix_ts)` | Convert a 32-bit Unix timestamp to DATETIME |
| UNIX_TIMESTAMP | `UNIX_TIMESTAMP(col)` | Convert DATETIME to a 32-bit Unix timestamp |
| FROM_TIMESTAMP | `FROM_TIMESTAMP(ns)` | Convert nanosecond integer to DATETIME |
| TO_TIMESTAMP | `TO_TIMESTAMP(col)` | Convert DATETIME to nanosecond integer |

---

## SYSDATE / NOW {#sysdate--now}

Pseudocolumns that return current system time. `SYSDATE` and `NOW` return the same value.

```sql
SYSDATE
NOW
```

```sql
Mach> SELECT SYSDATE, NOW;
SYSDATE                         NOW
-------------------------------------------------------------------
2017-01-16 14:14:53 310:973:000 2017-01-16 14:14:53 310:973:000
```

---

## TO_DATE {#to_date}

Converts a string to `DATETIME` using the specified format. The default format is
`YYYY-MM-DD HH24:MI:SS mmm:uuu:nnn`.

```sql
TO_DATE(date_string [, format_string])
```

```sql
Mach> SELECT TO_DATE('2014-12-30 11:22:33 444:555:666');
2014-12-30 11:22:33 444:555:666

Mach> SELECT TO_DATE('1999-12-31 13:12:32', 'YYYY-MM-DD HH24:MI:SS');
1999-12-31 13:12:32 000:000:000

Mach> SELECT TO_DATE('1999', 'YYYY');
1999-01-01 00:00:00 000:000:000
```

`TO_DATE_SAFE()` returns NULL instead of an error when conversion fails.

```sql
Mach> SELECT TO_DATE_SAFE('2016-12-32', 'YYYY-MM-DD');
NULL
```

---

## TO_CHAR (DATETIME) {#to_char-datetime}

Converts a `DATETIME` column value to a string. The default format is `YYYY-MM-DD HH24:MI:SS mmm:uuu:nnn`.

```sql
TO_CHAR(datetime_col [, format_string])
```

### Format strings {#format-strings}

| Format | Description |
|------------|------|
| `YYYY` | Four-digit year |
| `YY` | Two-digit year |
| `MM` | Two-digit month (`01–12`) |
| `MON` | Three-letter English month abbreviation (JAN, FEB, ...) |
| `DD` | Two-digit day of the month |
| `DAY` | Three-letter English weekday abbreviation (SUN, MON, ...) |
| `IW` | ISO 8601 week (`1~53`, Monday-based) |
| `WW` | Week of year (`1~53`, independent of weekday) |
| `W` | Week of month (`1~5`, independent of weekday) |
| `HH` | Two-digit hour |
| `HH12` | 12-hour clock (`1~12`) |
| `HH24` | 24-hour clock (`0~23`) |
| `HH2`, `HH3`, `HH6` | Truncate hours to the specified multiple |
| `MI` | Two-digit minute |
| `MI2`, `MI5`, `MI10`, `MI20`, `MI30` | Truncate minutes to the specified multiple |
| `SS` | Two-digit second |
| `SS2`, `SS5`, `SS10`, `SS20`, `SS30` | Truncate seconds to the specified multiple |
| `AM` | AM/PM |
| `mmm` | Three-digit millisecond component (`0–999`) |
| `uuu` | Three-digit microsecond component (`0–999`) |
| `nnn` | Three-digit nanosecond component (`0–999`) |

```sql
Mach> SELECT TO_CHAR(dt, 'YYYY-MM-DD HH24:MI:SS') FROM V2F_DATETIME_TABLE;
2014-12-30 11:22:33
2013-11-11 01:02:03

Mach> SELECT TO_CHAR(dt, 'YYYY-MM-DD HH24:MI:SS mmm.uuu.nnn') FROM V2F_DATETIME_TABLE;
2014-12-30 11:22:33 444.555.666
2013-11-11 01:02:03 000.000.000
```

---

## ADD_TIME {#add_time}

Adds or subtracts years, months, days, hours, minutes, and seconds from `DATETIME`. Milliseconds,
microseconds, and nanoseconds are not supported.

```sql
ADD_TIME(column, time_diff_format)
```

The format of `time_diff_format` is `"Year/Month/Day Hour:Minute:Second"`. Each component can be positive or negative.

```sql
-- One year later
Mach> SELECT ADD_TIME(dt, '1/0/0 0:0:0') FROM V2F_TIME_BINS;

-- One hour, one minute, and one second later
Mach> SELECT ADD_TIME(dt, '0/0/0 1:1:1') FROM V2F_TIME_BINS;

-- One year, one month, and one day earlier
Mach> SELECT ADD_TIME(dt, '-1/-1/-1 0:0:0') FROM V2F_TIME_BINS;
```

---

## DATE_TRUNC {#date_trunc}

Truncates a `DATETIME` value to the specified unit. With `count`, truncates to that multiple of the unit.

```sql
DATE_TRUNC(field, date_val [, count])
```

### Supported units and maximum ranges {#supported-units-and-maximum-ranges}

| Unit | Maximum Range |
|-----------|----------|
| `nanosecond` (`nsec`) | 1,000,000,000 (1 second) |
| `microsecond` (`usec`) | 60,000,000 (60 seconds) |
| `millisecond` (`msec`) | 60,000 (60 seconds) |
| `second` (`sec`) | 86,400 (1 day) |
| `minute` (`min`) | 1,440 (1 day) |
| `hour` | 24 (1 day) |
| `day` | 1 |
| `week` | 1 (starts on Sunday) |
| `month` | 1 |
| `year` | 1 |

```sql
-- Truncate to seconds
Mach> SELECT COUNT(*), DATE_TRUNC('second', i2) tm FROM V2F_TIME_BINS GROUP BY tm ORDER BY 2;

-- Truncate to 2-second intervals
Mach> SELECT COUNT(*), DATE_TRUNC('second', i2, 2) tm FROM V2F_TIME_BINS GROUP BY tm ORDER BY 2;

-- Truncate to 2-minute intervals (same as DATE_TRUNC('second', time, 120))
Mach> SELECT COUNT(*), DATE_TRUNC('minute', ts, 2) tm FROM V2F_TIME_BINS GROUP BY tm;
```

---

## DATE_BIN {#date_bin}

Buckets `DATETIME` by the specified unit and count relative to `origin`. If omitted, origin is
`1970-01-01 00:00:00` in the local time zone.

```sql
DATE_BIN(field, count, source [, origin])
```

```sql
-- 2-hour buckets with a specific origin
SELECT DATE_BIN('hour', 2, time, TO_DATE('2020-01-01 00:00:00')) FROM V2F_TIME_BINS ORDER BY time;

-- 3-hour buckets aligned to the local timezone
SELECT DATE_BIN('hour', 3, ts) FROM V2F_TIME_BINS ORDER BY ts;
```

---

## DAYOFWEEK {#dayofweek}

Returns the weekday of a `DATETIME` value as an integer.

```sql
DAYOFWEEK(date_val)
```

| Return Value | Weekday |
|--------|------|
| 0 | Sunday |
| 1 | Monday |
| 2 | Tuesday |
| 3 | Wednesday |
| 4 | Thursday |
| 5 | Friday |
| 6 | Saturday |

```sql
SELECT DAYOFWEEK(dt) FROM V2F_TIME_BINS;
```

---

## YEAR / MONTH / DAY {#year--month--day}

Extracts year, month, and day from `DATETIME` as integers.

```sql
YEAR(datetime_col)
MONTH(datetime_col)
DAY(datetime_col)
```

```sql
Mach> SELECT YEAR(c1), MONTH(c1), DAY(c1) FROM V2F_EXTRACT_TABLE;
year(c1)    month(c1)   day(c1)
---------------------------------
2001        1           1
```

---

## FROM_UNIXTIME / UNIX_TIMESTAMP {#from_unixtime--unix_timestamp}

`FROM_UNIXTIME` converts a 32-bit Unix timestamp integer to `DATETIME`. `UNIX_TIMESTAMP` converts DATETIME
to a 32-bit Unix timestamp.

```sql
FROM_UNIXTIME(unix_timestamp_value)
UNIX_TIMESTAMP(datetime_value)
```

```sql
Mach> SELECT FROM_UNIXTIME(315540671);
1980-01-01 11:11:11 000:000:000

Mach> INSERT INTO V2F_UNIX_TABLE VALUES (UNIX_TIMESTAMP('2001-01-01'));
Mach> SELECT * FROM V2F_UNIX_TABLE;
C1
-----------
978274800
```

---

## FROM_TIMESTAMP / TO_TIMESTAMP {#from_timestamp--to_timestamp}

`FROM_TIMESTAMP` converts an integer count of nanoseconds since 1970-01-01 00:00:00 UTC to `DATETIME`.
`TO_TIMESTAMP` converts DATETIME to nanoseconds elapsed since the same epoch.

The epoch appears as 1970-01-01 09:00:00 in UTC+09:00.
Dates and times in the examples below use UTC+09:00.

```sql
FROM_TIMESTAMP(nanosecond_time_value)
TO_TIMESTAMP(datetime_value)
```

```sql
Mach> SELECT FROM_TIMESTAMP(1562302560007248869);
2019-07-05 13:56:00 007:248:869

Mach> SELECT TO_TIMESTAMP(c1) FROM V2F_DATETIME_TBL;
to_timestamp(c1)
-----------------------
1262308210000000000
```

**Nanosecond arithmetic**

```sql
-- 1ms (1,000,000 ns) before the current time
SELECT FROM_TIMESTAMP(SYSDATE - 1000000);
```

## Choose the current time source {#clocks}

Use a separate connection for this time zone exercise. After switching to `UTC`, open a new connection or set the session time zone back to `Asia/Seoul` to compare the results with the UTC+09:00 examples.

{{< dbms_since "v9.0.0" >}}

The reference instant is the start of BEGIN in an explicit transaction and the statement start
otherwise. Choose a clock by how often its value should change.

| Function | Type | Clock |
|---|---|---|
| `CURRENT_TIMESTAMP`, `TRANSACTION_TIMESTAMP()`, `NOW()` | DATETIME | Reference instant |
| `STATEMENT_TIMESTAMP()` | DATETIME | Statement start |
| `CLOCK_TIMESTAMP()` | DATETIME | Evaluation |
| `CURRENT_DATE`, `LOCALTIME`, `LOCALTIMESTAMP` | DATE, TIME, TIMESTAMP WITHOUT TIME ZONE | Session zone |
| `UTC_DATE()`, `UTC_TIME()`, `UTC_TIMESTAMP()` | DATE, TIME, TIMESTAMP WITHOUT TIME ZONE | UTC |

```sql
SELECT CURRENT_TIMESTAMP, TRANSACTION_TIMESTAMP(), NOW(),
       STATEMENT_TIMESTAMP(), CLOCK_TIMESTAMP();
SELECT UTC_DATE(), UTC_TIME(3), UTC_TIMESTAMP(6), LOCALTIMESTAMP;
```

Legacy `NOW` without parentheses and `SYSDATE` reuse the first clock reading in an execution.
`CURRENT_TIMESTAMP(p)`, `LOCALTIME(p)`, `LOCALTIMESTAMP(p)`, `UTC_TIME(p)` and `UTC_TIMESTAMP(p)`
round fractional seconds to 0–9 digits (default 9).

### When the reference time changes {#when-the-reference-time-changes}

```sql
SELECT NOW = SYSDATE AS legacy_same;
SELECT NOW() = CURRENT_TIMESTAMP AS same_instant;
SELECT CURRENT_TIMESTAMP = TRANSACTION_TIMESTAMP() AS same_tx;
SELECT CURRENT_DATE = CAST(CURRENT_TIMESTAMP AS DATE) AS same_day;
SELECT LOCALTIME = CAST(CURRENT_TIMESTAMP AS TIME) AS same_time;
SELECT CURRENT_TIMESTAMP(0), CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(9);
SELECT LOCALTIME(0), LOCALTIME(6), LOCALTIME;
BEGIN;
SELECT CURRENT_TIMESTAMP AS tx_start, STATEMENT_TIMESTAMP() AS stmt_start;
SELECT NOW() AS tx_start, STATEMENT_TIMESTAMP() AS stmt_start;
COMMIT;
SELECT CURRENT_TIMESTAMP AS next_start;
```

The five comparisons return true. The two tx_start values inside BEGIN match. Each statement sets
its own stmt_start. A savepoint rollback preserves the BEGIN time. Preparation does not freeze a
clock and fetching another row does not start a new execution.

Each precision rounds the original value directly. LOCALTIME wraps at midnight. CURRENT_DATE uses
the unrounded date, which can differ from a rounded timestamp near midnight. Use
`CURRENT_TIMESTAMP(3)` for milliseconds. CLOCK_TIMESTAMP() may repeat within the system clock
resolution.

```sql
ALTER SESSION SET TIMEZONE = 'Asia/Seoul';
SELECT CURRENT_DATE, UTC_DATE(), LOCALTIME, UTC_TIME(3);
SELECT CURRENT_TIMESTAMP, LOCALTIMESTAMP, UTC_TIMESTAMP();
SELECT (UTC_TIMESTAMP() AT TIME ZONE 'UTC') = CURRENT_TIMESTAMP AS same_instant;
```

The last comparison is true. Interpreting UTC_TIMESTAMP() in UTC recovers the reference instant.

## ISO 8601 and RFC 3339 input {#iso90}

{{< dbms_version_status "changed" "v9.0.0" >}}

Separate the date and time with a space or `T`. `Z` denotes UTC, and `+09:00` denotes a time zone nine hours ahead of UTC. If you omit the offset, the session time zone applies. Fractional seconds take 1 to 9 digits.

```sql
SELECT TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00.1Z')) -
       TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00Z')) AS elapsed_ns;
```

The result is 100,000,000 nanoseconds. If `.1` in an existing input means one millisecond, specify `YYYY-MM-DD HH24:MI:SS.mmm`. For local times where Z was appended as a literal, remove it from both the input and the format. See the [migration guide](/dbms/reference/support-scope-constraints/compatibility-version/#upgrade90).

### Display fractional seconds {#display-fractional-seconds}

Use `mmm`, `uuu` and `nnn` for the millisecond, microsecond and nanosecond groups. Run this on a
test connection set to UTC.

```sql
ALTER SESSION SET TIMEZONE = 'UTC';
SELECT TO_CHAR(TO_DATE('2024-05-06T16:30:00.123456789Z'),
               'YYYY-MM-DD HH24:MI:SS.mmmuuunnn') AS utc_text,
       TO_CHAR(TIME '12:34:56.123456789', 'HH24:MI:SS.mmmuuu') AS clock_text;
```

| utc_text | clock_text |
|---|---|
| 2024-05-06 16:30:00.123456789 | 12:34:56.123456 |

## AT TIME ZONE {#at-zone}

{{< dbms_since "v9.0.0" >}}

`expression AT TIME ZONE zone`

| expression | Result |
|---|---|
| DATETIME | TIMESTAMP WITHOUT TIME ZONE |
| TIMESTAMP WITHOUT TIME ZONE | DATETIME |
| NULL | NULL |

Specify an IANA region or fixed offset. Invalid zones raise an error and leave session settings
intact. The third argument to TO_CHAR also formats in a chosen zone. This example returns
`2024-05-07 01:30:00.123.456.789`.

```sql
SELECT TO_CHAR(TO_DATE('2024-05-06T16:30:00.123456789Z'),
               'YYYY-MM-DD HH24:MI:SS.mmm.uuu.nnn', 'Asia/Seoul') AS label;
```

## Choose an input format {#format90}

{{< dbms_since "v9.0.0" >}}

Auto-detection accepts T, t or one space between date and time. Append Z, z, ±HH:MM, ±HHMM or ±HH
directly after the time. Offset hours range from 00 to 23 and minutes from 00 to 59.

```sql
ALTER SESSION SET TIMEZONE = 'UTC';
SELECT TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00Z')) AS UTC_NS,
       TO_TIMESTAMP(TO_DATE('2024-05-06T16:00:00+09:00')) AS SEOUL_NS;
SELECT TO_CHAR(TO_DATE('2024-05-06T07:00:00.123456Z'),
               'YYYY-MM-DD HH24:MI:SS mmm:uuu:nnn') AS T;
SELECT TO_CHAR(
    TO_DATE('06/05/2024 16:07:08', 'DD/MM/YYYY HH24:MI:SS'),
    'YYYY-MM-DD HH24:MI:SS'
) AS formatted_time;
SELECT TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00.123456Z')) AS auto_ns,
       TO_TIMESTAMP(TO_DATE('2024-05-06 07:00:00 123:456:000 +00:00',
                            'YYYY-MM-DD HH24:MI:SS mmm:uuu:nnn TZH:TZM')) AS format_ns;
```

The two comparisons yield matching pairs of `1714978800000000000` and `1714978800123456000`
respectively. MM denotes month and MI minute. YY maps 00–69 to 2000–2069 and 70–99 to 1970–1999.

```sql
SELECT TO_DATE('2024-05-06 16:00:00 +09:00', 'YYYY-MM-DD HH24:MI:SS TZH:TZM');
SELECT TO_DATE('2024-05-06 16:00:00 +0900',  'YYYY-MM-DD HH24:MI:SS TZHTZM');
SELECT TO_DATE('2024-05-06 16:00:00 +09',    'YYYY-MM-DD HH24:MI:SS TZH');
SELECT TO_DATE('2024-05-06T07:00:00Z',       'YYYY-MM-DDTHH24:MI:SSZ');
```

All four offset forms represent 07:00 UTC. Fractional seconds are padded on the right with zeros to obtain nanoseconds. The last nine digits in the following results are 100000000, 120000000, …, 123456789.

```sql
SELECT TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00.1Z')) AS ns1,
       TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00.12Z')) AS ns2,
       TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00.123Z')) AS ns3,
       TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00.1234Z')) AS ns4,
       TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00.12345Z')) AS ns5,
       TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00.123456Z')) AS ns6,
       TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00.1234567Z')) AS ns7,
       TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00.12345678Z')) AS ns8,
       TO_TIMESTAMP(TO_DATE('2024-05-06T07:00:00.123456789Z')) AS ns9;
```

Invalid dates, hour 24, leap seconds, fractional seconds with 10 or more digits, +24:00, +09:60, and repeated suffixes are rejected. Conversion can raise error 300 and INSERT can raise 2233. The example below returns NULL. For ISO boundaries in SAMPLE BY, use uppercase T with Z or ±HH:MM.

```sql
SELECT TO_DATE_SAFE('2024-02-30T07:00:00Z');
```

Use a zone token once at the end. TZH requires a sign and two hour digits. TZM supplies minutes and
cannot stand alone. Match spaces in the input. Use automatic detection for variable fractional
precision.
