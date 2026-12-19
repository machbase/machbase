---
type: dbms
title: What a TAG observation represents
weight: 10
toc: true
description: See why a sensor name can have many rows and when to choose BASETIME or BASEDISTANCE.
nextstep: tables/tag/table-structure-schema
aliases:
  - /dbms/tag-table-usage/overview-use-criteria/
  - /dbms-9.0/tag-table-usage/overview-use-criteria/
---

{{< dbms_since "v8.5.0" >}}

Use time to track a sensor over one day and distance to find thin spots along a pipe. TAG groups
repeated observations by name. You can insert multiple rows with the same name. A matching name
alone never deduplicates those rows.

| Question | What one tag name identifies | Axis |
|---|---|---|
| When did the temperature rise? | One temperature sensor | Specify the measurement time with `BASETIME` |
| Where did the pipe wall thin? | One inspection run on one pipe | Use `BASEDISTANCE` for distance from a reference point |

When you inspect the pipe again next month, you may obtain a different value at the same location.
See [Distance axis design](/dbms/tables/tag/table-structure-schema/#distance-axis-design-tag)
for how to include the run in the name and distinguish it from the earlier inspection.

<figure class="dbms-figure">
<figcaption>Two readings from one sensor</figcaption>
<div class="flow-frame">
<svg role="img" aria-label="TEMP_001 has separate DATA rows for 25.5 and 25.7 and a single METADATA row for the current location." viewBox="0 0 760 207" xmlns="http://www.w3.org/2000/svg">
<title>Two readings from one sensor</title>
<text x="119" y="29" class="flow-label">Tag name</text>
<text x="372" y="29" class="flow-label">DATA · readings</text>
<text x="636" y="29" class="flow-label">METADATA · current</text>
<rect x="22" y="71" width="194" height="70" rx="8" fill="var(--mist)"/>
<text x="119" y="104">TEMP_001</text>
<text x="119" y="124" class="flow-detail">One sensor</text>
<rect x="274" y="46" width="196" height="54" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<text x="372" y="71">10:00 · 25.5</text>
<text x="372" y="91" class="flow-detail">First reading</text>
<rect x="274" y="112" width="196" height="54" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<text x="372" y="137">10:01 · 25.7</text>
<text x="372" y="157" class="flow-detail">Second reading</text>
<rect x="537" y="71" width="198" height="70" rx="8" fill="var(--tint)"/>
<text x="636" y="104">Location · floor 1</text>
<text x="636" y="124" class="flow-detail">One current record</text>
<path d="M216 106 H245 V73 H273 m-8 -6 8 6 -8 6 M245 106 V139 H273 m-8 -6 8 6 -8 6" fill="none" stroke="var(--b)" stroke-width="2"/>
<path d="M537 106 H505 V73 H471 m8 -6 -8 6 8 6 M505 106 V139 H471 m8 -6 -8 6 8 6" fill="none" stroke="var(--a)" stroke-width="2"/>
<text x="119" y="191" class="flow-detail">One name</text>
<text x="372" y="191" class="flow-detail">Two observations</text>
<text x="636" y="191" class="flow-detail">Same site at both times</text>
</svg>
</div>
<div class="flow-compact">
<div><strong>One tag name</strong><br>Thermometer TEMP_001</div>
<div><strong>Two DATA rows</strong><br>25.5 at 10:00 and 25.7 at 10:01</div>
<div><strong>One METADATA row</strong><br>Both observations show the current location on floor 1.</div>
</div>
<p>The location is not copied into every reading. To preserve earlier locations, record the location at the time of each observation separately.</p>
</figure>

<a id="overview-tag-characteristics"></a>

## TAG table characteristics {#tag-table-characteristics}

`PRIMARY KEY` specifies the tag name. Unlike the unique key for each row of a relational table,
it identifies the subject of repeated measurements. Each table uses either a time axis or a distance axis.

```sql
-- Time-axis TAG for observations over time.
CREATE TAG TABLE ch5_overview_time (
    name VARCHAR(64) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE SUMMARIZED
);

-- Distance-axis TAG for observations over distance or position.
-- Distance-axis TAG does not support ROLLUP.
CREATE TAG TABLE ch5_overview_distance (
    name     VARCHAR(64) PRIMARY KEY,
    distance DOUBLE BASEDISTANCE,
    value    DOUBLE
);
```

In both examples the first column is the name and the second is the axis. Use `DATETIME BASETIME`
for time. For distance, combine `DOUBLE`, `LONG` or `ULONG` with `BASEDISTANCE`. If you use `SUMMARIZED`,
specify it on the third column. For column order and supported types, see [Create, alter and drop](/dbms/tables/tag/create-alter-drop/).
For model selection, see [Table structure and schema](/dbms/tables/tag/table-structure-schema/).

`SUMMARIZED` marks a representative statistics/aggregation column. It does
not automatically create a ROLLUP object.

The following table describes three kinds of information in TAG tables. DATA holds the observation
rows you supply. METADATA and STAT provide separate access to current attributes and statistics
for each tag.

| Scope | Meaning |
|---|---|
| Tag name | First column identifying a sensor or repeatedly observed entity |
| DATA | User-supplied observation row with an axis value and multiple DATA columns |
| METADATA | Current attributes per tag such as location, unit and settings, separate from regular DATA columns |
| STAT | Per-tag ingestion statistics in `V$<TABLE>_STAT`, outside the sample table’s columns |

<a id="overview-tag-use-criteria"></a>

## When to use TAG {#when-to-use-tag}

- Continuously append histories of multiple entities using one schema.
- Frequently query time/distance ranges for specific tags.
- Select tags by current attributes and analyze their histories.
- Store and query repeated interval statistics on a time axis. See
  [TAG ROLLUP](/dbms/tables/rollup/) for aggregation design.

The single-value model assigns a separate tag to each metric. The multi-value model stores measurements
from the same observation, such as temperature and pressure, together in one row. Keep readings
taken at different times separate and define how to handle missing data and quality. Even readings
with the same timestamp may be duplicates. Check the policy for repeated names, times and values
separately.

<a id="overview-tag-not-use"></a>

## When to consider other tables {#when-to-consider-other-tables}

| Requirement | Alternative |
|---|---|
| Searches where the event itself matters more than the observed subject | LOG |
| General predicates and changes on persistent reference data | LOOKUP |
| Explicit multi-DML transactions and relational changes | TRANSACTION (Standard Edition only) |
| Shared state cache rebuildable from a source | VOLATILE |

TAG also supports JOIN and limited value correction. Do not assume that JOIN
requirements rule out TAG or that every measurement must use TAG.

Only Standard Edition supports a DATA UPDATE. Cluster Edition permits a METADATA UPDATE only, so
plan to reinsert and reaggregate readings that need correction.

<a id="overview-tag-design-flow"></a>

## Design sequence {#design-sequence}

1. Define whether a tag identifies a sensor, equipment item, or inspection run.
2. Define the meaning and units of measurement time or distance/position.
3. Define value types, NULL/quality indicators, and observation frequency.
4. Separate per-observation attributes from current METADATA.
5. Compare range-query, aggregation, correction, and retention needs with Edition support.

The newly created tables are still empty. Inspect their structure in machsql and compare the `BASETIME`
and `BASEDISTANCE` declarations. In an SDK, skip the `DESC` command.

```text
-- Inspect the example schemas.
DESC ch5_overview_time;
DESC ch5_overview_distance;
```

If you created both tables, remove them as follows.

```sql
-- Clean up to avoid name conflicts with later examples.
DROP TABLE ch5_overview_distance;
DROP TABLE ch5_overview_time;
```

Continue with [Schema Design](/dbms/tables/tag/table-structure-schema/) and
[Ingestion and Query Exercises](/dbms/tables/tag/data-input-mutation/).
