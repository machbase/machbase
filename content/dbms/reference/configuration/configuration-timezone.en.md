---
type: docs
title: '20.2.4 Timezone Configuration Dictionary'
weight: 50
toc: true
aliases:
  - /dbms-9.0/reference/configuration/configuration-timezone/
---

{{< dbms_since "v8.5.0" >}}

Machbase supports a timezone option for client connections. Internally, datetime values are
processed as nanosecond values; the timezone option affects conversion to and from strings.

## Set a regional time zone {#zone90}

{{< dbms_since "v9.0.0" >}}

On Standard and Cluster, specify UTC, a fixed offset or an IANA name at login or during the session.
Pass a name such as `Asia/Seoul` to `-z` in machsql or machloader. Region names follow seasonal
changes.

```sql
ALTER SESSION SET TIMEZONE = 'America/New_York';
SELECT TO_DATE('2024-03-09 12:00:00') + INTERVAL '1 day' AS tomorrow,
       TO_DATE('2024-03-09 12:00:00') + INTERVAL '24 hours' AS elapsed;
```

This changes display and interpretation of unzoned input on this connection. Stored instants and
transaction state remain intact. Invalid regions return error 3044 and retain the previous setting.
[Results](../../../time-series-sql/date-arithmetic/)

## Supported Timezone Format

| Format | Example | Description |
|------|------|------|
| UTC offset | `+0900`, `-0530` | Hour and minute offset from UTC |

Use a fixed offset in 8.5 and 8.7.

## Client Timezone Settings

### machsql

Use `-z` to set the session timezone.

```bash
machsql -s 127.0.0.1 -u SYS -p MANAGER -z +0900
```

### machloader

Use `-z` to set the timezone for datetime conversion during import and export.

```bash
machloader -i -d data.csv -t table_name -z +0900
machloader -o -d data.csv -t table_name -z +0900
```

### JDBC

For JDBC timezone settings, check the connection options in the driver documentation.
This page describes the `+-HHMM` offset format used by `machsql` and `machloader`.

## Timezone Precedence

An explicit client timezone, such as `-z +0900`, applies to input and output conversion in that session.

## Timezone Conversion Example

Connect as follows to use the `+0900` timezone.

```bash
machsql -s 127.0.0.1 -u SYS -p MANAGER -z +0900
```

## Connection and execution time

Login without a zone uses the server default offset. Some tools supply their own offset. UTC, GMT, Z
and fixed offsets have no seasonal transitions. `TIMEZONE_OFFSET` gives the current offset in
seconds. Avoid applying it to historical data.

```sql
ALTER SESSION SET TIMEZONE = 'America/New_York';
SELECT TO_TIMESTAMP(TO_DATE('2024-07-15 12:00:00')) AS NS;
ALTER SESSION SET TIMEZONE = 'UTC';
SELECT TO_CHAR(FROM_TIMESTAMP(1721059200000000000), 'YYYY-MM-DD HH24:MI:SS') AS T;
```

Summer noon in New York is 16:00 UTC. Prepared statements use the new zone on their next execution.
Open cursors retain the zone used at open. Prepare again if the result shape changes.

```sql
ALTER SESSION SET TIMEZONE = 'America/New_York';
SELECT CAST(TO_DATE('2024-01-01T02:00:00Z') AS DATE) AS local_day;
ALTER SESSION SET TIMEZONE = 'UTC';
SELECT CAST(TO_DATE('2024-01-01T02:00:00Z') AS DATE) AS local_day;
```

That instant falls on 2023-12-31 in New York and 2024-01-01 in UTC. Changing zones preserves the
transaction instant and stored DATE and TIME fields.

| SDK | Option |
|---|---|
| Native, JDBC, .NET 40 | `TIMEZONE=America/New_York` |
| Python | `connect(timezone='Asia/Seoul', …)` |
| Node.js | `createConnection({timezone: 'Asia/Seoul', …})` |
| [Embedded](../../../development-tools-integration/concepts-common/embedded/) | `MachConnectWithTimezone` |

Naive Python datetime and .NET Unspecified inputs use the session zone for DATETIME conversion.
Specify UTC or an offset to identify an instant. Node.js returns DATETIME in UTC nanoseconds.

### List installed regions

```bash
cat "$MACHBASE_HOME/share/zoneinfo/tzdata.version"
find "$MACHBASE_HOME/share/zoneinfo" \( -type f -o -type l \) \
  ! -name LICENSE ! -name tzdata.version -printf '%P\n' | sort
```

Native 4.0.5 sends zone rules at login and on changes. Clients through 4.0.4 receive only a
five-character offset at login. Upgrade the SDK or convert on the server with TO_DATE and TO_CHAR
for seasonal or session changes. Older servers do not accept region names. Keep tzdata identical on
Broker and execution nodes and restart all after updates. Mismatches prevent distributed
preparation.

The 2026f data shipped with 9.0 provides 597 names including aliases. The server uses the installation’s own data. Compare the installed version with the [full list](/dbms/timezones-2026f.txt).

On Standard, SAMPLE BY with ALIGN TO CALENDAR defaults to the session calendar. TIME ZONE 'UTC'
changes only that aggregation's boundaries. Arbitrary offset strings are invalid there. WITH OFFSET
shifts the boundary.
