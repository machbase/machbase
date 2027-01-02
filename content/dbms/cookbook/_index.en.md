---
type: dbms
title: "SQL cookbook by use case"
weight: 130
toc: true
description: "Analyze trades, quotes, outages, energy, travel distances, joint angles and equipment history in SQL."
---

The **SQL Cookbook** is a collection of worked examples that answer practical questions with
small datasets and runnable SQL. Predict the result first, then run the query and check why it
returned those rows.

To find how many minutes a machine was idle, pair each stop with a restart and add the
durations. Counting stops alone answers a different question. Before adapting a recipe, check
the device key, time unit and treatment of a missing end event.

{{< dbms_since "v9.0.0" >}} These exercises use Standard Edition. Each recipe links to the setup files and SQL.
Start in a practice database with no conflicting table names. Run each shared setup script just once.

## Run SQL on a complete dataset {#sectors}

Explore a sample in your browser, then load it into a standalone DBMS with the setup SQL.
If you loaded the same tables in Neo, go straight to the analysis.
The six exercises are followed by 26 focused recipes.

[All exercise files](/assets/examples/all.zip) · [Use the same data in Neo dashboards](/neo/cookbook/)

{{< sector-cards >}}

## Diagnose equipment on a production line {#diagnose-equipment-on-a-production-line}

{{< dbms-cards >}}
cookbook/stage-transfer|Convert a local CSV to Parquet|Upload with PUT, convert and download with GET
cookbook/latest|What is each motor’s temperature now?|Get the latest reading for two motors whose timestamps differ.
cookbook/temperature-delta|How much has the temperature changed?|See which previous row LAG selects for each motor.
cookbook/spike|Which machines need attention?|Find readings where the rise or fall reaches a threshold.
cookbook/averages|How can I smooth short-term fluctuations?|Compare readings with a two-point moving average.
{{< /dbms-cards >}}

## Several ways to interpret the same event {#several-ways-to-interpret-the-same-event}

An alarm sounds 21 seconds after the reference time. A motor recorded 324 at 18 seconds and 484 at 22 seconds. What value should the display show at the alarm? The first three rows below select or estimate a single value. The remaining rows show changes and statistics around the alarm.

| Goal | Result | Exercise |
|---|---|---|
| Exclude information after the alarm | 324 | [State just before the stop](/dbms/cookbook/before-stop/) |
| Choose the closest measurement in time | 484 | [Nearest reading](/dbms/cookbook/nearest/) |
| Estimate along a straight line between two points | 444 | [Interpolate a missing value](/dbms/cookbook/interpolation/) |
| Follow changes after the alarm | 4 rows linked to event 2 | [Changes in two signals](/dbms/cookbook/splice/) |
| Summarize the preceding interval | 7 readings, mean ≈ 129.143 | [The minute before the alarm](/dbms/cookbook/window/) |
| Compare before, during, and after the alarm | 3 target times | [Query multiple offsets](/dbms/cookbook/horizon/) |

To show fewer points on a chart, compare [algorithms that select four out of eight points](/dbms/cookbook/downsample/) on a separate signal, `TS13_SUB`.

## Energy and buildings {#energy-and-buildings}

{{< dbms-cards >}}
cookbook/power-peak|When power demand peaked|Get both the maximum and its measurement time.
cookbook/energy-total|Convert power to energy|Accumulate one-minute average power in kWh.
cookbook/energy-rollup|Reusable interval statistics|Calculate two-minute statistics from a one-minute ROLLUP.
cookbook/building|Total building consumption|Use recursive SQL to count a shared meter only once.
{{< /dbms-cards >}}

## Files and robotics data {#files-and-robotics-data}

| Situation | Exercise |
|---|---|
| Find and fix invalid rows | [Identify bad rows in a five-row CSV](/dbms/cookbook/validate-csv/) |
| Count empty and missing values | [COUNT and NULL](/dbms/cookbook/null-count/) |
| Add up values across server files | [Combine two remote Parquet files](/dbms/cookbook/remote-files/) |
| Inspect raw bytes from a robot camera | [First MCAP frame](/dbms/cookbook/mcap-image/) |
| Preserve waveform length and NULLs | [Write and restore HDF5 arrays](/dbms/cookbook/array-export/) |

## Maintenance search and operations {#maintenance-search-and-operations}

- [Compare vector distances for maintenance passages](/dbms/cookbook/manual-search/)
- [Search for the word “pump” and related symptoms](/dbms/cookbook/hybrid-search/)
- [Trace a bearing to related equipment and documents](/dbms/cookbook/graph/)
- [Distinguish Express storage warnings from blocked queries](/dbms/cookbook/storage-limit/)
- [Verify the data after restoring an incremental backup](/dbms/cookbook/check-restore/)
