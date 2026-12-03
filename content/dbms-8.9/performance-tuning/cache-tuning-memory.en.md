---
type: docs
title: '15.6 PVO Cache and Memory Tuning'
weight: 140
toc: true
aliases:
  - /dbms-8.9/tag-table-usage/tag-cache-operations/
---

<a id="pvo-cache"></a>

## PVO Cache operations

PVO Cache reuses SQL execution plans. It does not cache query result rows.

<a id="tuning-memory-configuration"></a>

## Memory configuration tuning

Plan PVO Cache, Min-Max Cache, process limits, and transient query memory within the available
physical memory budget.
