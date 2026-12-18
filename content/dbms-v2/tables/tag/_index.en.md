---
type: dbms-v2
title: TAG tables
weight: 10
toc: true
original: /dbms/tag-table-usage/
description: Record observations by name and time or distance. Manage current metadata, duplicates, aggregates, and corrections.
nextstep: tables/tag/overview-use-criteria
---

{{< dbms_since >}}

Thermometer `TEMP_001` reports readings at 10:00 and 10:01. One tag name has **two rows** of measurement
history. Store current attributes needed once per tag, such as sensor location, in `METADATA`.
Keep each timestamp’s value and quality code in `DATA`.

{{< v2-path "Create your first TAG table" "[Choose an axis](/dbms-v2/tables/tag/overview-use-criteria/)" "[Create the table](/dbms-v2/tables/tag/create-alter-drop/)" "[Insert two rows](/dbms-v2/tables/tag/data-input-mutation/)" "[Query an interval](/dbms-v2/tables/tag/query-analysis/)" >}}

{{< v2-cards >}}
tables/tag/table-structure-schema|Design measurement columns|Time and distance axes, limits, waveforms, and binary data
tables/tag/tag-metadata|Manage sensor attributes|Store location, state, JSON, and ARRAY attributes per tag
tables/tag/tag-data-update-correction|Correct invalid readings|Decide whether to keep the original, handle NULLs, and rebuild ROLLUPs
tables/tag/patterns-scenarios|Sensor, meter, and vehicle models|Analyze factory data and meters shared by several assets in a building
{{< /v2-cards >}}

<a id="after-collection-begins-ref"></a>

## After collection begins {#after-collection-begins}

| Situation | Where to look |
|---|---|
| Register sensors before taking measurements | Read the CSV with [tagmetaimport](/dbms-v2/tables/tag/tagmetaimport/) and count registered sensors separately from measurement rows |
| An old packet arrives again | Set the detection window and deletion range in [Deduplication and retention policies](/dbms-v2/tables/tag/operations-lifecycle/) |
| Check late arrivals for each sensor | Distinguish axis range from the latest row in [TAG queries and statistics](/dbms-v2/tables/tag/query-analysis/#tag-stat-axis-schema) |
| Search repeatedly for abnormal readings | Separate name and axis range from value filters in [Index selection](/dbms-v2/tables/tag/index-performance/) |
| Failed correction or statistics column error | Check tag and time predicates and the axis type in [Troubleshoot by symptom](/dbms-v2/tables/tag/constraints-errors-troubleshooting/) |
| Hourly statistics over a long period | See [ROLLUP](/dbms-v2/tables/rollup/) for automatic aggregation and interval rebuilds |

## Exercises and supported operations {#exercises-and-supported-operations}

Each page uses its own practice table. If a table named in the setup SQL already exists, check
whether another application owns it. Never drop it without checking. Run successful and intentional
failure examples separately. Apply cleanup SQL only to objects created for the current exercise.

TAG DATA UPDATE is available only in Standard Edition. Check edition support for the automatic
duplicate detection window, METADATA ALTER and individual LSL/USL operations as well. See [When ingested values become visible](/dbms-v2/architecture/visibility/)
for the timing of SQL INSERT and Append acknowledgments, storage buffer updates, indexing and statistics.
