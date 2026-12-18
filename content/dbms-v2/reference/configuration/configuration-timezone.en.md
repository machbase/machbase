---
type: dbms-v2
title: "Time zones and timestamp interpretation"
weight: 50
toc: true
original: /dbms/reference/configuration/configuration-timezone/
description: "Check the session time zone and UTC offset. Compare a calendar day in New York with 24 elapsed hours and the corresponding UTC dates."
nextstep: query/time-zones
---

The same equipment alarm can appear on January 1 in Seoul and on the previous day in New York. Check whether the input string includes `Z` or a UTC offset, then check the time zone of the connection used for the query. The [same instant in different regions](/dbms-v2/query/time-zones/) exercise shows how the calendar date can change.

{{< dbms_since "v8.5.0" >}}

`DATETIME` stores an instant with nanosecond precision. The time zone determines how the server interprets input without an offset and how it displays the same instant as a string.

### Time zone of a connection {#session-zone}

On a 9.0 server, run this read-only SQL and match the connection ID and database name to those used by the device.

```sql
SELECT id, current_db_name, timezone, timezone_offset
FROM v$session
WHERE closed = 0 ORDER BY id;
```

For example, `TIMEZONE` set to `+0900` and `TIMEZONE_OFFSET` equal to 32400 indicate a time zone nine hours ahead of UTC. `TIMEZONE_OFFSET` is in seconds. For a named region, the offset at query time can differ from the offset on a past measurement date. Do not add the current offset to every historical value. This query shows connection time zones even if a search for `TIMEZONE` in `V$PROPERTY` returns zero rows.

## Set a regional time zone {#zone90}

{{< dbms_since "v9.0.0" >}}

In Standard and Cluster, you can specify UTC, a fixed offset or an IANA region at connection time or afterward. Use `-z` in `machsql` or `machloader` to set a name such as `Asia/Seoul`. Named regions account for seasonal changes in the offset.

Use a separate connection for the time zone exercise below. Record the current time zone before you begin. Restore it afterward or close the practice connection. In particular, never return a connection to a pool with the changed setting still active.

```sql
ALTER SESSION SET TIMEZONE = 'America/New_York';
SELECT TO_DATE('2024-03-09 12:00:00') + INTERVAL '1 day' AS tomorrow,
       TO_DATE('2024-03-09 12:00:00') + INTERVAL '24 hours' AS elapsed;
```

| Expression | Result displayed in New York | Reason |
|---|---|---|
| `1 day` | March 10, 2024 at 12:00 | Same local time on the next calendar day |
| `24 hours` | March 10, 2024 at 13:00 | 24 elapsed hours, during which the clock moved forward one hour |

A time zone change preserves the stored instant and leaves the transaction uncommitted. An invalid region name is rejected with `ERR-03044` and the previous setting stays active. See [Calendar units and elapsed time](/dbms-v2/query/date-arithmetic/) for the autumn example.

## Supported time zone format {#supported-time-zone-format}

| Format | Example | Description |
|------|------|------|
| UTC offset | `+0900`, `-0530` | Fixed hours and minutes from UTC, independent of season |
| UTC designation | `UTC`, `GMT`, `Z` | Time zone names in 9.0 with no offset from UTC |
| Region name | `Asia/Seoul`, `America/New_York` | In 9.0, apply regional rules for the date in question. |

Use a fixed offset in 8.5 and 8.7.

## Client time zone settings {#client-time-zone-settings}

### machsql {#machsql}

Use `-z` to set the session time zone.

```bash
machsql -s 127.0.0.1 -u SYS -p MANAGER -z +0900
```

### machloader {#machloader}

Use `-z` to set the time zone for datetime conversion during import and export.

```bash
machloader -i -d data.csv -t table_name -z +0900
machloader -o -d data.csv -t table_name -z +0900
```

### JDBC {#jdbc}

JDBC drivers that support 9.0 can specify a region in the connection options, as in `TIMEZONE=Asia/Seoul`. Check the effective region in [V$SESSION](#session-zone) after you connect. For older client limitations, see [Connection and execution time](#connection-and-execution-time).

## Time zone precedence {#time-zone-precedence}

1. If the input contains `Z` or an explicit offset, that offset determines the instant.
2. Input without an offset uses the current connection’s time zone. Specify it when connecting, as in `-z +0900`, or change it afterward with `ALTER SESSION`.
3. If the connection request omits time zone information, the server’s default offset applies. Check whether your tool supplies its own time zone.

## Time zone conversion example {#time-zone-conversion-example}

Connect as follows to use the `+0900` time zone.

```bash
machsql -s 127.0.0.1 -u SYS -p MANAGER -z +0900
```

## Connection and execution time {#connection-and-execution-time}

Display the same instant in New York and UTC. The example takes the nanosecond value `NS` from the first query and uses it unchanged in the second.

```sql
ALTER SESSION SET TIMEZONE = 'America/New_York';
SELECT TO_TIMESTAMP(TO_DATE('2024-07-15 12:00:00')) AS NS;
ALTER SESSION SET TIMEZONE = 'UTC';
SELECT TO_CHAR(FROM_TIMESTAMP(1721059200000000000), 'YYYY-MM-DD HH24:MI:SS') AS T;
```

The first query returns 1721059200000000000 for `NS`. The second returns `2024-07-15 16:00:00`. A prepared statement uses the new setting on its next execution. An open cursor continues reading its remaining rows in the region active when it opened. Prepare the statement again if the result structure changes.

```sql
ALTER SESSION SET TIMEZONE = 'America/New_York';
SELECT CAST(TO_DATE('2024-01-01T02:00:00Z') AS DATE) AS local_day;
ALTER SESSION SET TIMEZONE = 'UTC';
SELECT CAST(TO_DATE('2024-01-01T02:00:00Z') AS DATE) AS local_day;
```

That instant falls on 2023-12-31 in New York and 2024-01-01 in UTC. Changing zones preserves the transaction instant and stored DATE and TIME fields.

| SDK | Setting |
|---|---|
| Native, JDBC, .NET 40 | `TIMEZONE=America/New_York` |
| Python | `connect(timezone='Asia/Seoul', …)` |
| Node.js | `createConnection({timezone: 'Asia/Seoul', …})` |
| [Embedded](/dbms-v2/connect/concepts-common/embedded/) | `MachConnectWithTimezone` |

Naive Python datetime and .NET Unspecified inputs use the session zone for DATETIME conversion. Specify UTC or an offset to identify an instant. Node.js returns DATETIME in UTC nanoseconds.

### List installed regions {#list-installed-regions}

The following Linux example uses GNU find. Check the installation home used to start the server.

```bash
cat "$MACHBASE_HOME/share/zoneinfo/tzdata.version"
find "$MACHBASE_HOME/share/zoneinfo" \( -type f -o -type l \) \
  ! -name LICENSE ! -name tzdata.version -printf '%P\n' | sort
```

Native 4.0.5 transmits regional rules on connection and on time zone changes. Clients at 4.0.4 or earlier receive only the five-character offset at connection time. To account for seasonal changes or a different region, update the SDK or use TO_DATE and TO_CHAR on the server. Older servers do not support region names. In Cluster, keep tzdata consistent across the Broker and execution nodes. Restart them all after an update. A version mismatch causes distributed execution preparation to fail.

The 2026f data shipped with 9.0 provides 597 names including aliases. The server uses the installation’s own data. Compare the installed version with the [full list](/dbms/timezones-2026f.txt).

On Standard, SAMPLE BY with ALIGN TO CALENDAR defaults to the session calendar. TIME ZONE 'UTC' changes only that aggregation's boundaries. Arbitrary offset strings are invalid there. WITH OFFSET shifts the boundary.
