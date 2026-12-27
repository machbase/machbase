---
type: dbms
title: "Diagnose PVO cache and memory usage"
weight: 60
toc: true
description: "For repeated SQL, separate the cost of preparing the plan from the cost of reading data on each execution."
aliases:
  - /dbms/performance-tuning/cache-tuning-memory/
  - /dbms/tag-table-usage/tag-cache-operations/
  - /dbms-9.0/performance-tuning/cache-tuning-memory/
  - /dbms-9.0/tag-table-usage/tag-cache-operations/
---

{{< dbms_since >}}

<a id="pvo-cache"></a>

## PVO cache operations {#pvo-cache-operations}

The PVO cache in Standard Edition reuses execution plans from SQL parsing, validation and optimization. A dashboard that repeats the same query can reuse the initial plan. Each run still reads the relevant data, so the returned rows can differ.

{{< dbms-path "Repeated SQL execution" "Submit query" "Build or reuse plan" "Read data" "Return results" >}}

| Symptom | Where to look | Interpretation |
|---|---|---|
| Plan builds rise even for repeated queries | `CACHE_HIT`, `CACHE_MISS`, and `BUILD_COUNT` in `V$PVO_CACHE_STAT` | Compare increases over the same interval. Check that SQL and parameter types match. |
| Cache usage approaches the limit | `CACHE_MEMORY_USAGE`, `CACHE_MAX_MEMORY_SIZE`, `EVICT_COUNT` | Check whether frequently reused plans are being evicted |
| Low cache use for specific SQL | `HANDLE_COUNT` and `HIT_COUNT` in `V$PVO_CACHE_LIST` | Check bind types, date formats, session time zones, and other differences that affect plan reuse |
| Queries are slow despite cache hits | [Execution plan](/dbms/operations/tuning/performance-query-tuning/#use-explain) | Check the time range, rows read, sort work, and result transfer volume first |

Check for server restarts or statistics resets between samples. Mask identifiers and input values in SQL before sharing. [Virtual table columns](/dbms/reference/system-catalog/virtual-table-full/#pvo-statement-cache) · [PVO settings](/dbms/reference/configuration/pvo-cache/)

[FLUSH PVO_CACHE](/dbms/operations/admin/alter-system/#flush-pvo-cache) can trigger new plan builds on subsequent queries. If new data appears late, first check ingestion completion, the transaction’s read point, and ROLLUP status.

<a id="tuning-memory-configuration"></a>

## Memory configuration tuning {#memory-configuration-tuning}

Allow physical memory for the OS and other services. Record actual database process usage and temporary memory for concurrent tasks together.

| Scope | Settings to check | Common pitfall |
|---|---|---|
| Process | `PROCESS_MAX_SIZE` | Some limits are [fixed by edition](/dbms/operations/license/) |
| Plan cache | `PVO_CACHE_MAX_MEMORY_SIZE` | Confusing the per-shard limit with the total cache budget |
| TAG cache | `TAG_CACHE_MAX_MEMORY_SIZE`, `TAG_CACHE_POOL_COUNT` | The first value limits one pool. Account for the number of pools when computing the total. |
| Min-Max cache | `DISK_COLUMNAR_TABLE_COLUMN_MINMAX_CACHE_SIZE` | Check the column being queried and the column the setting actually affects |
| TRANSACTION | [`TX_TABLE_BUFFER_SIZE`](/dbms/reference/configuration/configuration/#tx-table-buffer-size) | Count this allocation once per process at startup, regardless of connection count. After reducing it, check disk I/O under the same workload. |
| Sorting and aggregation | `MAX_QPX_MEM` | Separate a sort problem in one query from memory pressure due to concurrent requests |

The sum of configured limits does not represent actual usage. Check [OS and server memory](/dbms/operations/admin/diagnosis-observability/#memory-capacity) at the same time and see [handling low memory](/dbms/troubleshooting/performance/#memory-out-of).

### Compare before and after the change {#compare-before-and-after-the-change}

1. Fix the SQL, input range, and concurrent request count.
2. Compare the first run and repeated runs separately. Use an isolated environment without clearing production caches.
3. Change one item at a time. Review plan reuse, row counts, sorting, and memory usage together.
4. Revert to the previous setting if faster responses cause excessive load on ingestion or other views.

## Result Cache {#result-cache}

{{< dbms_version_status "unsupported" "v8.7.0" >}} In 8.5, `ALTER SYSTEM FLUSH RESULT_CACHE` cleared cached query results. Check status in `V$RS_CACHE_LIST` and `V$RS_CACHE_STAT`. The PVO cache remains supported and reuses execution plans without storing query results.

[Migration from 8.5](/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870)
