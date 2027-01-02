---
type: dbms
title: LOOKUP tables
weight: 50
toc: true
description: Store sensor and equipment reference data. Check keys, memory use, joins to readings, and the effect of changing a rule.
nextstep: tables/lookup/overview-use-criteria
aliases:
  - /dbms/lookup-table-usage/
  - /dbms-9.0/lookup-table-usage/
---

{{< dbms_since >}}

A **LOOKUP table** stores reference information that many records share, keyed by a code or
name. For example, you can join readings to a device catalog by ID instead of repeating the
manufacturer and model in every reading.

Sensor `TEMP-01` sends readings every second, but its location, unit and operating status change
only occasionally. Store this **current reference data** in LOOKUP and join it to measurement history
by sensor name. The data survives a server restart. Queries use all rows and indexes loaded in memory.

{{< dbms-path "Build a sensor reference table" "[Decide what to keep](/dbms/tables/lookup/overview-use-criteria/)" "[Design keys and columns](/dbms/tables/lookup/table-structure-schema/)" "[Create the table](/dbms/tables/lookup/create-alter-drop/)" "[Change attributes](/dbms/tables/lookup/data-input-mutation/)" "[Join readings](/dbms/tables/lookup/query-analysis/)" >}}

{{< dbms-cards >}}
tables/lookup/primary-key-policy|Choose equipment keys|Equipment that changes names and prices that depend on product and region
tables/lookup/sequence-column|Generate numbers|Generate IDs with NEXTVAL, insert 100, then check the next value
tables/lookup/json-column-query|Look up device settings|Read units and alarm thresholds from JSON and compare numeric values
tables/lookup/predicate-update-delete|Update several rows at once|Count by site and status, update states, and remove retired equipment
{{< /dbms-cards >}}

<a id="check-results-after-updating-reference-data-ref"></a>

## Check results after updating reference data {#check-results-after-updating-reference-data}

| Situation | Where to look |
|---|---|
| Changing a threshold flags yesterday’s readings as alarms | Compare current and historical criteria in the [code, equipment and threshold examples](/dbms/tables/lookup/patterns-scenarios/) |
| Frequent lookups by location as well as sensor name | Account for memory in [Primary keys and secondary indexes](/dbms/tables/lookup/index-performance/) |
| Server restart or backup restore | Compare sample keys and join results in [Operations and recovery](/dbms/tables/lookup/operations-lifecycle/) |
| Primary key, memory and modification errors | Check restrictions in [Error codes and fixes](/dbms/tables/lookup/constraints-errors-troubleshooting/) |

Consider [VOLATILE](/dbms/tables/volatile/) for temporary state that can be rebuilt from
the source after a restart. Use [TRANSACTION](/dbms/tables/transaction/) when several business
changes must be committed or rolled back together.
