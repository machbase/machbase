---
type: dbms
title: Correct past aggregates with ROLLUP_REBUILD
weight: 100
toc: true
description: Correct two past readings, check which buckets are rebuilt, and compare standard and Custom ROLLUP results.
nextstep: tables/rollup/performance-tuning-rollup
aliases:
  - /dbms/tag-rollup-usage/rollup-rebuild/
  - /dbms/tag-rollup-usage/delete-partial-rebuild-rollup/
  - /dbms-9.0/tag-rollup-usage/rollup-rebuild/
  - /dbms-9.0/tag-rollup-usage/delete-partial-rebuild-rollup/
---

{{< dbms_since "v8.5.0" >}}

Change the value 200 at 00:00:30 to 20 and the value 300 at 00:01:00 to 30. Even after `FORCE`
processes all new input, previously computed statistics can remain unchanged. For supported **Standard Edition**
hierarchies, `ROLLUP_REBUILD` removes the affected buckets and recalculates them from the source.

{{< callout type="warning" >}}
You also need **the other original readings in the same bucket**. When the raw data retention period
has expired and some rows have been deleted, you cannot reproduce the original statistics. Check
how far recalculation extends into higher levels before running it.
{{< /callout >}}

## Check supported targets first {#check-supported-targets-first}

| Target | Current support |
|---|---|
| Complete SEC → MIN → HOUR hierarchy created using WITH ROLLUP | Regular numeric, extended and whole-document JSON aggregates |
| Supported Custom tree linked to the source | Check 1 SEC/1 MIN/1 HOUR intervals and SELECT compatibility with rebuild boundaries |
| Manually created regular ROLLUP with a custom name and interval | Do not assume the same support as automatic hierarchies |
| Automatic MIN/HOUR-only hierarchy without SEC | Not considered a complete default hierarchy |
| Custom with other intervals, such as 10 MIN | Interval unsupported by this procedure |
| Cluster Edition | Unsupported |

Custom SELECT buckets, INTERVAL, and reference time zone must align with rebuild boundaries. First
inspect the tree for unsupported jobs. Creation support for a Custom expression or interval does not
imply rebuild support.

## Time arguments and bucket boundaries {#time-arguments-and-bucket-boundaries}

Use a timestamp string or TO_DATE with a constant string. The argument does not accept general
DATETIME expressions such as arithmetic with NOW or bound parameters.

The range expands to whole buckets, including the buckets containing the start and end times. At
1-minute resolution, 00:00:30–00:01:00 recomputes both 00:00 and 00:01, covering [00:00:00, 00:02:00).
Equal start and end times still recompute that bucket. A start later than the end raises an error.
Higher levels expand the range to their wider buckets.

<figure class="dbms-figure">
<figcaption>When the end time is the first instant of the next minute</figcaption>
<div class="flow-frame">
<svg role="img" aria-label="Change 200 at 00:00:30 and 300 at 00:01:00. Rebuilding both complete minutes also needs the values 1 and 4." viewBox="0 0 760 249" xmlns="http://www.w3.org/2000/svg">
<title>When the end time is the first instant of the next minute</title>
<rect x="193" y="27" width="371" height="34" rx="8" fill="var(--sand)"/>
<text x="379" y="50">Range · 00:00:30 to 00:01:00</text>
<rect x="25" y="85" width="348" height="116" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<rect x="383" y="85" width="351" height="116" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<text x="192" y="109" class="flow-label">00:00 bucket</text>
<text x="557" y="109" class="flow-label">00:01 bucket</text>
<path d="M285 61 V129 M472 61 V129" fill="none" stroke="var(--c)" stroke-width="2" stroke-dasharray="4 4"/>
<rect x="40" y="130" width="145" height="56" rx="8" fill="var(--mist)"/>
<text x="112.5" y="156">Keep 1</text>
<text x="112.5" y="176" class="flow-detail">00:00:00</text>
<rect x="211" y="130" width="147" height="56" rx="8" fill="var(--sand)"/>
<text x="284.5" y="156">200 → 20</text>
<text x="284.5" y="176" class="flow-detail">00:00:30</text>
<rect x="398" y="130" width="147" height="56" rx="8" fill="var(--sand)"/>
<text x="471.5" y="156">300 → 30</text>
<text x="471.5" y="176" class="flow-detail">00:01:00</text>
<rect x="572" y="130" width="147" height="56" rx="8" fill="var(--mist)"/>
<text x="645.5" y="156">Keep 4</text>
<text x="645.5" y="176" class="flow-detail">00:01:30</text>
<text x="199" y="227">Mean 10.5 = (1 + 20) ÷ 2</text>
<text x="559" y="227">Mean 17 = (30 + 4) ÷ 2</text>
</svg>
</div>
<div class="flow-compact">
<div><strong>Rebuild arguments</strong><br>From 00:00:30 to 00:01:00</div>
<div><strong>Full 00:00 minute</strong><br>Keep 1 and change 200 to 20. The mean is 10.5.</div>
<div><strong>Full 00:01 minute</strong><br>Change 300 to 30 and keep 4. The mean is 17.</div>
</div>
<p>Rebuild both one-minute buckets containing the start and end times. Hourly aggregates also require the original data for the entire hour.</p>
</figure>

## Correct a default hierarchy and a Custom ROLLUP {#correct-a-default-hierarchy-and-a-custom-rollup}

### 1. Preparation and initial aggregation {#1-preparation-and-initial-aggregation}

```sql
CREATE TAG TABLE ch6_rebuild (
    name VARCHAR(32) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE SUMMARIZED
) WITH ROLLUP (SEC);
CREATE TAG TABLE ch6_rebuild_dst (
    name VARCHAR(32) PRIMARY KEY, time DATETIME BASETIME, sum_value DOUBLE, cnt LONG
);
CREATE ROLLUP ch6_rebuild_custom INTO (ch6_rebuild_dst)
AS (
    SELECT name, DATE_TRUNC('minute', time) AS time, SUM(value), COUNT(value)
      FROM ch6_rebuild GROUP BY name, time
) INTERVAL 1 MIN;

INSERT INTO ch6_rebuild VALUES ('S1', TO_DATE('2026-01-01 00:00:00'), 1);
INSERT INTO ch6_rebuild VALUES ('S1', TO_DATE('2026-01-01 00:00:30'), 200);
INSERT INTO ch6_rebuild VALUES ('S1', TO_DATE('2026-01-01 00:01:00'), 300);
INSERT INTO ch6_rebuild VALUES ('S1', TO_DATE('2026-01-01 00:01:30'), 4);
EXEC TABLE_FLUSH(ch6_rebuild);

SELECT DISTINCT ROLLUP_NAME, INTERVAL_TIME FROM V$ROLLUP
 WHERE ROOT_TABLE = 'CH6_REBUILD' ORDER BY INTERVAL_TIME, ROLLUP_NAME;
ALTER ROLLUP _CH6_REBUILD_ROLLUP_SEC FORCE;
ALTER ROLLUP _CH6_REBUILD_ROLLUP_MIN FORCE;
ALTER ROLLUP _CH6_REBUILD_ROLLUP_HOUR FORCE;
ALTER ROLLUP ch6_rebuild_custom FORCE;
SELECT rollup('min', 1, time) AS bucket, AVG(value)
  FROM ch6_rebuild WHERE name = 'S1'
 GROUP BY bucket ORDER BY bucket;
```

Verify that automatically generated names in control commands match V$ROLLUP above. Do not guess
names of other objects. Initial minute averages are 100.5 and 152.

### 2. Correct source data and rebuild {#2-correct-source-data-and-rebuild}

```sql
UPDATE ch6_rebuild SET value = 20
 WHERE name = 'S1' AND time = TO_DATE('2026-01-01 00:00:30');
UPDATE ch6_rebuild SET value = 30
 WHERE name = 'S1' AND time = TO_DATE('2026-01-01 00:01:00');
EXEC ROLLUP_REBUILD(ch6_rebuild, 'S1',
    TO_DATE('2026-01-01 00:00:30'),
    TO_DATE('2026-01-01 00:01:00'));
```

<a id="3-compare-source-regular-and-custom-rollup-results-ref"></a>

### 3. Compare source, regular and Custom ROLLUP results {#3-compare-source-regular-and-custom-rollup-results}

```sql
SELECT DATE_TRUNC('minute', time) AS bucket, SUM(value), COUNT(value), AVG(value)
  FROM ch6_rebuild WHERE name = 'S1'
 GROUP BY bucket ORDER BY bucket;
SELECT rollup('min', 1, time) AS bucket, SUM(value), COUNT(value), AVG(value)
  FROM ch6_rebuild WHERE name = 'S1'
 GROUP BY bucket ORDER BY bucket;
SELECT time, SUM(sum_value), SUM(cnt), SUM(sum_value) / SUM(cnt)
  FROM ch6_rebuild_dst WHERE name = 'S1'
 GROUP BY time ORDER BY time;
```

In machsql, use the command below to check how far aggregation lags. In an SDK, skip this command
and query [V$ROLLUP](/dbms/tables/rollup/ingestion-control-rollup/#state-status-rollup-wakeup-interval-vrollup).

```text
SHOW ROLLUPGAP;
```

Compare the results for the source, regular ROLLUP and custom destination with the following values.

| Start of 1-minute interval | Average before correction | Values to recalculate | Sum | Count | Average after correction |
|---|---:|---|---:|---:|---:|
| 00:00 | 100.5 | 1 and 20 | 21 | 2 | 10.5 |
| 00:01 | 152 | 30 and 4 | 34 | 2 | 17 |

The reading 4 at 00:01:30 is later than the end argument. It is included because it falls in the same bucket.

## Operational impact and failure recovery {#operational-impact-and-failure-recovery}

The affected job catches up with pending input, pauses, recalculates from the source and then resumes.
Rebuilding can affect ingestion and query response times. In a test environment, measure the delay
and interruption to confirm they are acceptable for your queries and data collection.

Do not assume all levels can be rolled back in one atomic transaction. Recovery after a failure
is best effort, so check the actual data and V$ROLLUP. A job originally stopped may not return
to that state. Before retrying, check target support, the remaining source data and the full reaggregation range.

Even with a valid rebuild target, specifying a nonexistent tag can complete without changing any
values. Compare the actual results to confirm that the intended tag was processed. A success response
alone is insufficient. Deleted source data cannot be used to reconstruct the original statistics.

## Clean up {#clean-up}

```sql
DROP ROLLUP ch6_rebuild_custom;
DROP TABLE ch6_rebuild_dst;
DROP TABLE ch6_rebuild CASCADE;
```

Remove custom destinations separately. If you must change a regular definition or the procedure
does not cover your case, plan a supported replacement definition and data migration. Do not delete
internal storage tables directly. For exact arguments, see the [REBUILD reference](/dbms/sql/syntax/rollup-rebuild-syntax/).
