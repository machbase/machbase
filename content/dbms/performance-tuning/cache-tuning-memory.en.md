---
type: docs
title: '16.6 PVO Cache and Memory Tuning'
weight: 140
toc: true
aliases:
  - /dbms/tag-table-usage/tag-cache-operations/
  - /dbms-9.0/performance-tuning/cache-tuning-memory/
  - /dbms-9.0/tag-table-usage/tag-cache-operations/
---

{{< dbms_since >}}

<a id="pvo-cache"></a>

## PVO Cache operations

PVO Cache reuses SQL execution plans. It does not cache query result rows.

<a id="tuning-memory-configuration"></a>

## Memory configuration tuning

Plan PVO Cache, Min-Max Cache, process limits, and transient query memory within the available
physical memory budget.

## Result Cache

{{< dbms_version_status "unsupported" "v8.7.0" >}} In 8.5, `ALTER SYSTEM FLUSH RESULT_CACHE` cleared cached query results. Use `V$RS_CACHE_LIST` and `V$RS_CACHE_STAT` to inspect them. PVO Cache still reuses execution plans and does not store query results.

[Migration from 8.5](../../reference/support-scope-constraints/compatibility-version/#removed-features-870)
