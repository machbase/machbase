---
type: docs
title: '14.11 Analyze data across time zones'
weight: 110
toc: true
---

{{< dbms_since "v9.0.0" >}}

A reading can fall on different reporting dates in Seoul and UTC. Use `AT TIME ZONE` to see both
local times in one row.

```sql
ALTER SESSION SET TIMEZONE = 'UTC';
SELECT TO_DATE('2024-05-06T16:30:00.123456789Z') AT TIME ZONE 'Asia/Seoul' AS seoul,
       TO_DATE('2024-05-07T01:30:00.123456789+09:00') AT TIME ZONE 'UTC' AS utc_time;
```

| seoul | utc_time |
|---|---|
| 2024-05-07 01:30:00.123456789 | 2024-05-06 16:30:00.123456789 |

Both inputs represent the same instant. `TO_DATE` honors an explicit offset first. Convert to the
desired zone before extracting the reporting DATE.

| Input | AT TIME ZONE result |
|---|---|
| DATETIME | TIMESTAMP WITHOUT TIME ZONE |
| TIMESTAMP WITHOUT TIME ZONE | DATETIME |

The operator itself leaves session settings intact. See [converting
appointments](../../reference/sql/types/local-timestamp/) for the reverse direction.

## Skipped and repeated hours

```sql
SELECT (TIMESTAMP WITHOUT TIME ZONE '2024-03-10 02:30:00'
        AT TIME ZONE 'America/New_York') AT TIME ZONE 'UTC' AS spring_utc,
       (TIMESTAMP WITHOUT TIME ZONE '2024-11-03 01:30:00'
        AT TIME ZONE 'America/New_York') AT TIME ZONE 'UTC' AS fall_utc;
```

New York’s skipped 02:30 uses the earlier offset and yields 07:30 UTC. The repeated 01:30 uses the
later offset and yields 06:30 UTC. Specify `-04:00` for the first occurrence.
