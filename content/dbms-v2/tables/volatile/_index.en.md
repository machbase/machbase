---
type: dbms-v2
title: VOLATILE tables
weight: 60
toc: true
original: /dbms/volatile-table-usage/
description: Update the latest device state across connections and reload the cache from the source after a restart.
nextstep: tables/volatile/overview-use-criteria
---

{{< dbms_since >}}

The plant dashboard only needs the latest state of each device. Keep history in [TAG](/dbms-v2/tables/tag/)
or [LOG](/dbms-v2/tables/log/) and store the current state you can recompute in VOLATILE. Multiple
connections can then read the same values.

{{< callout type="warning" >}}
A server restart **preserves the table definition but clears the rows**. Closing one connection
leaves the rows intact. Before reopening the dashboard, reload the state from the source and verify
the device count and most recent measurement times.
{{< /callout >}}

{{< v2-path "Build a state cache" "[Check the source](/dbms-v2/tables/volatile/overview-use-criteria/)" "[Design keys](/dbms-v2/tables/volatile/table-structure-schema/)" "[Create the table](/dbms-v2/tables/volatile/create-alter-drop/)" "[Update state](/dbms-v2/tables/volatile/data-input-mutation/)" "[Query](/dbms-v2/tables/volatile/query-analysis/)" >}}

<a id="operational-checks-ref"></a>

## Operational checks {#operational-checks}

{{< v2-cards >}}
tables/volatile/operations-lifecycle|Reload the cache after restart|Choose a cutoff, reload source data, and resume collection
tables/volatile/index-performance|Search by device ID and name|Compare primary keys and REDBLACK indexes and check memory use
tables/volatile/constraints-errors-troubleshooting|Empty results and memory limits|Check restarts, shared limits, keys, and update filters
tables/lookup/overview-use-criteria|Persistent reference data|Keep an authoritative copy of locations and settings for recovery
{{< /v2-cards >}}
