---
type: dbms
title: Analyze data by time zone
weight: 110
toc: true
description: Display a single event on several local clocks and compare days when daylight saving time changes.
aliases:
  - /dbms/time-series-sql/time-zones/
---

{{< dbms_since "v9.0.0" >}}

{{< dbms-lab "timezone" "Show one UTC instant in local time" >}}

Set the display zone to `America/New_York` and select the two UTC times on November 3 in turn. Both show 01:30 on the local clock. They are actually an hour apart.

| UTC instant | New York time | UTC offset | Seoul time |
|---|---|---|---|
| 2024-11-03 05:30 | Nov 3, 01:30 | UTC−04:00 | Nov 3, 14:30 |
| 2024-11-03 06:30 | Nov 3, 01:30 | UTC−05:00 | Nov 3, 15:30 |

Joining on local time alone can merge two different events. Keep original timestamps in UTC and convert them for display in local reports. The chart uses the browser's time zone data. Different versions of the time zone database can use different transition rules. Compare the [server time zone data](/dbms/reference/configuration/configuration-timezone/) too.

## When one instant falls on different dates {#when-one-instant-falls-on-different-dates}

The SQL below needs no practice tables. Use a dedicated connection because `ALTER SESSION` changes the current session. The same sensor reading can fall on different reporting dates in Seoul and UTC. Use `AT TIME ZONE` to show both local times in one row.

```sql
ALTER SESSION SET TIMEZONE = 'UTC';
SELECT TO_DATE('2024-05-06T16:30:00.123456789Z') AT TIME ZONE 'Asia/Seoul' AS seoul,
       TO_DATE('2024-05-07T01:30:00.123456789+09:00') AT TIME ZONE 'UTC' AS utc_time;
```

| seoul | utc_time |
|---|---|
| 2024-05-07 01:30:00.123456789 | 2024-05-06 16:30:00.123456789 |

Both inputs represent the same instant. `TO_DATE` honors an explicit offset first. Convert to the desired zone before extracting the reporting DATE.

| Input | AT TIME ZONE result |
|---|---|
| DATETIME | TIMESTAMP WITHOUT TIME ZONE |
| TIMESTAMP WITHOUT TIME ZONE | DATETIME |

The operator itself leaves session settings intact. See [converting appointments](/dbms/sql/types/local-timestamp/) for the reverse direction.

## Skipped and repeated hours {#skipped-and-repeated-hours}

```sql
SELECT (TIMESTAMP WITHOUT TIME ZONE '2024-03-10 02:30:00'
        AT TIME ZONE 'America/New_York') AT TIME ZONE 'UTC' AS spring_utc,
       (TIMESTAMP WITHOUT TIME ZONE '2024-11-03 01:30:00'
        AT TIME ZONE 'America/New_York') AT TIME ZONE 'UTC' AS fall_utc;
```

In New York the skipped 02:30 in spring uses the pre-transition offset, giving 07:30 UTC. The repeated 01:30 in autumn uses the post-transition offset, giving 06:30 UTC. To record the first occurrence, pass a timestamp with an explicit offset to `TO_DATE`, such as `2024-11-03T01:30:00-04:00`.

For periodic reports, choose a [local calendar boundary](/dbms/query/sample/alignment/). For equipment uptime, measure [actual elapsed time](/dbms/query/date-arithmetic/). Close the practice connection or restore the previous session time zone when you finish.

## Comparing different date and time types {#mixed-time}

In 9.0 Standard, `DATE`, `TIMESTAMP WITHOUT TIME ZONE` and `DATETIME` support assignment and comparison in both directions.

| Operation | Rule |
|---|---|
| DATE → TIMESTAMP | Midnight on that date |
| TIMESTAMP → DATE | Calendar date only |
| DATETIME ↔ DATE / TIMESTAMP | Convert between local and absolute time in the session time zone |
| TIME ↔ DATETIME | No direct comparison. Supply a date as well |

The same session zone applies to `BETWEEN` and `IN`. In New York, the repeated local time `2024-11-03 01:30` matches the second occurrence, `06:30 UTC`, when compared to DATETIME.
Set the same session time zone on batch and dashboard connections before comparing dates.
