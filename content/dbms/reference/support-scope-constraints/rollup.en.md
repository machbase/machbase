---
type: dbms
title: "Support by ROLLUP type"
weight: 60
toc: true
description: "Compare creation, query, and rebuild support for minute averages, maximum values, ordered first and last values, and custom aggregates."
aliases:
  - /dbms/tag-rollup-usage/support-scope-rollup/
  - /dbms-9.0/reference/support-scope-constraints/rollup/
  - /dbms-9.0/tag-rollup-usage/support-scope-rollup/
---

First check the time axis and columns in [Source table and creation requirements](/dbms/tables/rollup/target-tag-table-design/). Then decide which values the report needs to read repeatedly.

| Values needed in the report | First method to consider | Restrictions to check |
|---|---|---|
| Per-minute averages and maxima over one month | Basic numeric ROLLUP | Specify the actual column and interval to aggregate. |
| Aggregate only rows that pass quality checks. | [Conditional ROLLUP](/dbms/tables/rollup/conditional-rollup/) | Use the same condition when checking the source. |
| Readings at the start and end of each interval | [Extension ROLLUP](/dbms/tables/rollup/extension-rollup/) | For multiple readings at the same instant, compare sequence numbers and sort direction. |
| Write a user-defined aggregate result to a separate TAG table. | Custom | Standard only. Create the target TAG table in advance. |
| Correct past measurements later. | [What can be rebuilt](/dbms/tables/rollup/rollup-rebuild/) | Check the stored aggregate type and remaining raw data range. |

{{< dbms_since >}}

<a id="support-scope-rollup-rebuild-cluster"></a>

## Edition and table scope {#edition-and-table-scope}

| Feature | Standard | Cluster |
|---|:---:|:---:|
| Create, query, and control ordinary, conditional, and extended ROLLUPs on time-axis TAG tables | O | O |
| Automatic creation using WITH ROLLUP | O | O |
| Supported JSON path and whole-document aggregation | O | O |
| Custom INTO...AS | O | X |
| ROLLUP_REBUILD | Supported for limited targets and arguments | X |

Time-axis ROLLUP does not apply to distance-axis TAG, LOG, TRANSACTION, VOLATILE, or LOOKUP tables. In Cluster Edition, check status by relevant node and hierarchy level.

## Creation types and columns {#creation-types-and-columns}

| Type | Requirements |
|---|---|
| Ordinary numeric | You can omit SUMMARIZED when specifying a supported numeric data column directly. |
| JSON path | JSON DATA column and a numeric path to aggregate |
| Whole JSON document | JSON SUMMARIZED column |
| WITH ROLLUP | The third column of a time-based TAG table, marked SUMMARIZED |
| Hierarchy with FROM | A larger interval that is an integer multiple of the original, with matching extension and mode settings |
| Custom | One source TAG table with a time axis and a compatible target TAG table created in advance |

## Aggregation and selection {#aggregation-and-selection}

Suppose the first interval has 2 valid readings averaging 10 and the second has 8 averaging 20. The overall average is `(2 × 10 + 8 × 20) ÷ 10 = 18`. Averaging the two interval averages gives 15. Keep the sum and valid count for each interval when combining Custom results.

Numeric ROLLUP provides MIN/MAX/SUM/COUNT/AVG/SUMSQ. Extended ROLLUP also provides FIRST/LAST. For Custom ROLLUP, reaggregate partial results yourself. Use sums and valid counts to combine averages. For FIRST/LAST, retain the original timestamps and any secondary sort keys. Whole-document JSON COUNT is the stored aggregate count. It can differ from COUNT(value) on the source.

Candidate selection depends on predicates, columns, paths, mode, and interval. Do not infer priority from ordinary/extended status alone or assume a 24 HOUR ROLLUP automatically applies to daily buckets. Check the [query rules](/dbms/tables/rollup/query-syntax-rollup/).

## Which ROLLUPs can you REBUILD? {#which-rollups-can-you-rebuild}

If new data has not appeared, check [execution status and unprocessed intervals](/dbms/tables/rollup/ingestion-control-rollup/) first. After correcting previously aggregated source values, `FORCE` alone may not suffice. `ROLLUP_REBUILD` recalculates **the entire intervals** containing the start and end times. For one-minute intervals, 00:00:30 through 00:01:00 affects two minutes. If retention has already removed other source rows in those intervals, stop and check your backup.

In Standard, rebuilding applies to complete automatic SEC/MIN/HOUR hierarchies and supported Custom configurations. Some configurations you can create are ineligible for rebuild, including arbitrary manual names, partial automatic hierarchies and 10 MIN Custom. Supported Custom time boundaries currently use 1 SEC, 1 MIN or 1 HOUR and must match the bucket in the SELECT. See the [REBUILD reference](/dbms/sql/syntax/rollup-rebuild-syntax/) for constant time arguments, expansion to whole buckets, state transitions and checks after an error.

## Privileges {#privileges}

Give the operational account database access and the required creation, deletion and query privileges. The following example grants only create and drop privileges to an existing account. Configure other necessary privileges separately.

```sql
GRANT CREATE, DROP ON DATABASE MACHBASEDB TO rollup_user;
```

Check ownership and operation scope in [Privilege Management](/dbms/operations/security/privileges/).

## Composite FIRST/LAST support {#composite-first-last-support}

> {{< dbms_since "v8.5.13" >}} {{< dbms_since "v8.7.3" >}} Composite FIRST/LAST and ordered EXTENSION ROLLUP are supported from 8.5.13 in the 8.5 series and 8.7.3 in the 8.7 series. Check the edition limits below.

From the minimum versions above, Standard and Cluster support composite-key queries on raw rows and ordered EXTENSION ROLLUPs on numeric targets. Creating a Custom ROLLUP and running its worker require Standard. Cluster returns `ERR-02837`. In Cluster, a SELECT that reaggregates summary rows already stored in a regular TAG table with composite FIRST/LAST is a supported distributed TAG query. An ordered ROLLUP definition must start with BASETIME as its first key. The source candidate timestamp in a regular TAG reaggregation has no such restriction.

In Standard, you can explicitly specify the public ROWID as a secondary key. It preserves the original row identifier and does not indicate insertion order. Existing ROWID restrictions apply. Cluster does not support this key. DECIMAL sort keys are also supported. Match the query’s keys and directions to the stored definition. Deploy the same supported build on all Cluster nodes. Mixed builds are unsupported.

An older binary without ordered ROLLUP support cannot safely open or MOUNT a database containing one, even if the metadata check passes. To roll back, restore a backup from before you introduced ordered ROLLUPs. A DROP of the ordered objects alone does not guarantee backward compatibility. See [Migration and rollback restrictions](/dbms/tables/rollup/extension-rollup/#ordered-rollup-compatibility).

[Complete data and ordered ROLLUP example](/dbms/tables/rollup/extension-rollup/#composite-first-last).
