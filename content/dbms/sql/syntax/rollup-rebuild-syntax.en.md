---
type: dbms
title: Recompute historical intervals with ROLLUP_REBUILD
weight: 190
toc: true
description: Identify the seconds, minutes, and hours affected by corrected readings, then compare the rebuilt aggregates with the source.
aliases:
  - /dbms/reference/sql/syntax/rollup-rebuild-syntax/
  - /dbms-9.0/reference/sql/syntax/rollup-rebuild-syntax/
---

{{< dbms_since "v8.5.0" >}}

If a minute average stays unchanged after you correct a tag reading, check the stored aggregate. `ROLLUP_REBUILD` recalculates historical intervals for a specified tag in Standard Edition. Cluster Edition does not support it.

> **Before you run the procedure** You also need the **other source rows** in the same intervals as the two corrected rows.
> If a retention policy removed source rows, stop and check backups and stored aggregates first.
> Recomputing without missing rows can change an existing result.

## Syntax and arguments {#syntax-and-arguments}

```text
EXEC ROLLUP_REBUILD(source_tag, tag_name, begin_time, end_time);
```

| Argument | Current Input |
|---|---|
| source_tag | Source TAG table identifier, qualified by owner if needed |
| tag_name | String naming one tag to rebuild |
| begin_time | Time string or TO_DATE with constant string arguments |
| end_time | End time in the same format, at or after begin_time |

Time arguments do not accept `NOW`, `NOW-1h`, column names, or bind parameters. For a relative range such as the last hour, calculate both endpoints in your tool and pass them as string constants. Make the date strings, format, and time zone explicit.

## Time range {#time-range}

An aggregation interval is called a bucket. Rebuilding includes both the bucket containing the start and the bucket containing the end.

| Times supplied for one-minute aggregates | Range recomputed |
|---|---|
| 00:00:30 to 00:00:30 | From 00:00:00 inclusive to 00:01:00 exclusive |
| 00:00:30 to 00:01:00 | From 00:00:00 inclusive to 00:02:00 exclusive |

The second example ends at the **first instant of the next minute**. Equal start and end times still select their bucket. A start later than the end is an error. At the HOUR level the range can expand to full hour buckets.

Passing the upper bound of a half-open source WHERE range directly may include the next bucket.
Determine impact from the actual corrected timestamps and each aggregate's bucket boundaries.

## Targets and constraints {#targets-and-constraints}

- Use a complete automatic SEC→MIN→HOUR hierarchy as the basic exercise target.
- Do not assume the same path handles manually named ordinary ROLLUPs or automatic hierarchies
  missing SEC.
- Custom trees use a separate path. Current time-boundary generation supports 1 SEC, 1 MIN, and
  1 HOUR. Other creatable intervals, such as 10 MIN, do not imply rebuild support.
- Custom SELECT buckets and origin must match rebuild boundaries.
- The operation may finish without recalculating anything if the tag does not exist. Verify the source tag name and actual results.
- If source data has been removed, statistics from before deletion cannot be restored.

## Example {#example}

In the [rebuild exercise](/dbms/tables/rollup/rollup-rebuild/), readings for `S1` in `ch6_rebuild` were corrected from 200 to 20 at 00:00:30 and from 300 to 30 at 00:01:00.

```sql
EXEC ROLLUP_REBUILD(ch6_rebuild, 'S1',
    TO_DATE('2026-01-01 00:00:30', 'YYYY-MM-DD HH24:MI:SS'),
    TO_DATE('2026-01-01 00:01:00', 'YYYY-MM-DD HH24:MI:SS'));
```

| Minute bucket | Average before correction | Corrected source data | Average after rebuild |
|---|---:|---|---:|
| 00:00 | 100.5 | 1, 20 | 10.5 |
| 00:01 | 152 | 30, 4 | 17 |

Check that each stored minute average matches the corresponding source average. If the custom target stores sums and counts, expect 21 and 2 for the first minute and 34 and 2 for the second.

## Job state and failures {#job-state-and-failures}

Related jobs pass through stop, recalculate, and restart stages. Normal aggregation is not
 guaranteed to continue unchanged during rebuilding. Test source-read stabilization and data
regeneration impact in an isolated environment.

A failure can leave some results changed. The operation may neither roll back completely nor automatically return to its previous stopped state. Check the source, target buckets, state in `V$ROLLUP`, unprocessed intervals, and first error. Resolve unsupported operations or correct the procedure before retrying.

Also check [Creation/Query Syntax](/dbms/sql/syntax/rollup-syntax/),
[Support Scope](/dbms/reference/support-scope-constraints/rollup/),
and [Troubleshooting](/dbms/troubleshooting/rollup/).
