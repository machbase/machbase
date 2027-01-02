---
type: dbms
title: "Performance tuning"
weight: 60
toc: true
description: "Identify where the slowdown occurs between ingestion and query results. Compare results for the same inputs before and after each change."
aliases:
  - /dbms/performance-tuning/
  - /dbms-9.0/performance-tuning/
---

{{< dbms_since >}}

**Performance tuning** starts with measuring the **bottleneck**, the part of a workload that
limits throughput or accounts for the most delay. A slow report might be scanning too many rows,
running short of memory for sorting or competing with other requests.

Record a baseline with the same data and concurrency. Change one factor at a time and check that
the faster run still returns the same rows and values.

[Diagnostic steps](/dbms/operations/tuning/performance-approach/) · [Read execution plans](/dbms/operations/tuning/performance-query-tuning/#use-explain) · [Out of memory](/dbms/troubleshooting/performance/#memory-out-of)

<a id="start-with-the-symptom-ref"></a>

## Start with the symptom {#start-with-the-symptom}

{{< dbms-cards >}}
operations/tuning/performance-tuning-modeling|Throughput drops as devices and columns increase|Separate measurements from reference data that rarely changes
operations/tuning/index-tuning|Full scan despite an index|Compare predicates, key order, build status, and write costs
operations/tuning/performance-tuning|Ingestion slows down or a backlog grows|Measure batch size, connections, failed rows, and time of the last write
operations/tuning/performance-query-tuning|Queries and analysis are slow|Check scan ranges, JOINs, sorts and windows in the execution plan.
operations/tuning/cache-tuning-memory|Repeated queries slow down or memory usage rises|Separate plan reuse, data reads, and concurrent memory use
operations/tuning/tuning-storage-cluster|Only one disk or node is slow|Compare device waits, checkpoints, and per-node load at the same time
{{< /dbms-cards >}}

<a id="when-does-the-delay-start-ref"></a>

## When does the delay start? {#when-does-the-delay-start}

{{< dbms-path "Verify a change" "Record the baseline" "Isolate the bottleneck" "Change one item" "Compare results and impact" >}}

Collect a baseline and a problem sample for **the same equipment, query period, and concurrent request count**. A faster reply is not comparable if it changes the sort order or the number of observations.

| First sign of delay | What to distinguish |
|---|---|
| Before execution | Time waiting for a pooled connection versus request latency after connecting |
| After SQL execution starts but before the first result | Lock waits, scan range, aggregation, and sort volume |
| From the first result until all rows arrive | Rows returned, column sizes, and client processing speed |
| At the end of a file upload or batch | Write acknowledgments, failure handling, retries, and free file system space |

If the server returns an error, start with [troubleshooting](/dbms/troubleshooting/). Record [session and statement status](/dbms/operations/admin/diagnosis-observability/#execution-session) before changing settings or indexes. Throughput and latency depend on hardware, data distribution, schema, and concurrency. Test settings for each environment.
