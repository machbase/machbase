---
type: dbms
title: "Choose and verify indexes"
weight: 30
toc: true
description: "Choose indexes based on frequent query conditions and key order. Check the access path and the cost of maintaining indexes during ingestion."
aliases:
  - /dbms/performance-tuning/index-tuning/
  - /dbms-9.0/performance-tuning/index-tuning/
---

{{< dbms_since >}}

A dashboard showing a full month of alarms and one looking up an error code for a particular machine read different fractions of the same table. Classify your query pattern before creating an index.

| Question | Check first |
|---|---|
| Does the query return most rows? | Fraction remaining after filtering and unnecessary output columns |
| Does it repeatedly look up a small set of keys? | Check the leading index column and predicate type |
| Still slow just after creation? | Build progress, key range in the plan, and rows read |
| Are the latest N rows or the next page slow? | [Sort keys and LIMIT](/dbms/operations/tuning/performance-query-tuning/#transaction-index-order-and-limit) |

<a id="checks-by-table-type-ref"></a>

## Checks by table type {#checks-by-table-type}

| Table type | Primary key and access path | Additional indexes |
|------------|--------------------|------------|
| TAG | Name and BASETIME access | Supported value and metadata indexes |
| LOG | `_ARRIVAL_TIME` range | LSM, BITMAP, KEYWORD |
| LOOKUP | PRIMARY KEY | Supported secondary indexes |
| VOLATILE | Selected PRIMARY KEY | REDBLACK secondary indexes |
| TRANSACTION | PRIMARY KEY | Relational secondary indexes |

For supported index types and syntax, see each table type's chapter and [Index Syntax](/dbms/sql/syntax/index-syntax/).

## Procedure {#procedure}

1. Record `EXPLAIN` and the result count for the slow SQL.
2. Check predicate selectivity and value distribution.
3. Check for an existing index with the same leading column.
4. Create one candidate index and wait for the build to finish.
5. Remeasure queries and ingestion under the same conditions.
6. Remove indexes that provide no benefit or impose excessive write costs.

Both statements below are built into machsql. Check the list of indexes and build status, then use `EXPLAIN` on the actual query to see whether the plan shows the candidate index and key range.

```sql
SHOW INDEXES;
SHOW INDEXGAP;
```

Do not assume a fixed throughput reduction per index. Results depend on row size, key distribution, concurrency, and storage. Measure with data representative of production.

## Important constraints {#important-constraints}

- Compare against a scan before indexing a column with low selectivity.
- Check whether functions or casts around indexed columns prevent key-range access.
- Design composite indexes around frequent predicate combinations and leading columns.
- During index creation, monitor ingestion and query load and `SHOW INDEXGAP`.
- Before removing an unused index, verify that peak and batch workloads do not need it.

### Index guides by table type {#index-guides-by-table-type}

[TAG](/dbms/tables/tag/index-performance/) ·
[LOG](/dbms/tables/log/index-performance/) ·
[TRANSACTION](/dbms/tables/transaction/index-performance/) ·
[LOOKUP](/dbms/tables/lookup/index-performance/) ·
[VOLATILE](/dbms/tables/volatile/index-performance/)
