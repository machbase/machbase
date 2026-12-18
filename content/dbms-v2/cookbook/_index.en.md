---
type: dbms-v2
title: Industrial Data Cookbook
weight: 130
toc: true
description: Work through practical SQL examples, from finding maintenance evidence in a machine’s history to loading only the valid rows from a file.
---

{{< dbms_since "v9.0.0" >}} These exercises use Standard Edition. Each recipe links to the setup files and SQL.
Start in a practice database with no conflicting table names. Run each shared setup script just once.

## Diagnose equipment on a production line {#diagnose-equipment-on-a-production-line}

{{< v2-cards >}}
cookbook/latest|What is each motor’s temperature now?|Get the latest reading for two motors whose timestamps differ.
cookbook/temperature-delta|How much has the temperature changed?|See which previous row LAG selects for each motor.
cookbook/spike|Which machines need attention?|Find readings where the rise or fall reaches a threshold.
cookbook/averages|How can I smooth short-term fluctuations?|Compare readings with a two-point moving average.
{{< /v2-cards >}}

## Several ways to interpret the same event {#several-ways-to-interpret-the-same-event}

An alarm sounds 21 seconds after the reference time. A motor recorded 324 at 18 seconds and 484 at 22 seconds. What value should the display show at the alarm? The first three rows below select or estimate a single value. The remaining rows show changes and statistics around the alarm.

| Goal | Result | Exercise |
|---|---|---|
| Exclude information after the alarm | 324 | [State just before the stop](/dbms-v2/cookbook/before-stop/) |
| Choose the closest measurement in time | 484 | [Nearest reading](/dbms-v2/cookbook/nearest/) |
| Estimate along a straight line between two points | 444 | [Interpolate a missing value](/dbms-v2/cookbook/interpolation/) |
| Follow changes after the alarm | 4 rows linked to event 2 | [Changes in two signals](/dbms-v2/cookbook/splice/) |
| Summarize the preceding interval | 7 readings, mean ≈ 129.143 | [The minute before the alarm](/dbms-v2/cookbook/window/) |
| Compare before, during, and after the alarm | 3 target times | [Query multiple offsets](/dbms-v2/cookbook/horizon/) |

To show fewer points on a chart, compare [algorithms that select four out of eight points](/dbms-v2/cookbook/downsample/) on a separate signal, `TS13_SUB`.

## Energy and buildings {#energy-and-buildings}

{{< v2-cards >}}
cookbook/power-peak|When power demand peaked|Get both the maximum and its measurement time.
cookbook/energy-total|Convert power to energy|Accumulate one-minute average power in kWh.
cookbook/energy-rollup|Reusable interval statistics|Calculate two-minute statistics from a one-minute ROLLUP.
cookbook/building|Total building consumption|Use recursive SQL to count a shared meter only once.
{{< /v2-cards >}}

## Files and robotics data {#files-and-robotics-data}

| Situation | Exercise |
|---|---|
| Find and fix invalid rows | [Identify bad rows in a five-row CSV](/dbms-v2/cookbook/validate-csv/) |
| Count empty and missing values | [COUNT and NULL](/dbms-v2/cookbook/null-count/) |
| Add up values across server files | [Combine two remote Parquet files](/dbms-v2/cookbook/remote-files/) |
| Inspect raw bytes from a robot camera | [First MCAP frame](/dbms-v2/cookbook/mcap-image/) |
| Preserve waveform length and NULLs | [Write and restore HDF5 arrays](/dbms-v2/cookbook/array-export/) |

## Maintenance search and operations {#maintenance-search-and-operations}

- [Compare vector distances for maintenance passages](/dbms-v2/cookbook/manual-search/)
- [Search for the word “pump” and related symptoms](/dbms-v2/cookbook/hybrid-search/)
- [Trace a bearing to related equipment and documents](/dbms-v2/cookbook/graph/)
- [Distinguish Express storage warnings from blocked queries](/dbms-v2/cookbook/storage-limit/)
- [Verify the data after restoring an incremental backup](/dbms-v2/cookbook/check-restore/)
