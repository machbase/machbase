---
type: dbms-v2
title: TRANSACTION tables
weight: 40
toc: true
original: /dbms/rdb-table-usage/
description: Practice business keys, state changes, transactions, conflict retries, and recovery in Standard Edition.
nextstep: tables/transaction/overview-use-criteria
---

{{< dbms_since "v8.7.0" >}}

A maintenance job uses 3 parts. If inventory decreases without a work record, the stock count cannot
be reconciled. In **Standard Edition**, store inventory and work records in TRANSACTION tables.
Check both changes on the same connection, then commit or roll them back together.

{{< v2-path "Inventory update exercise" "[Deduct 3 units](/dbms-v2/tables/transaction/overview-use-criteria/)" "[Check affected rows](/dbms-v2/tables/transaction/data-input-mutation/)" "[Commit or roll back](/dbms-v2/tables/transaction/transaction/)" "[Check two connections](/dbms-v2/tables/transaction/locking-conflict-timeout/)" >}}

{{< callout type="warning" >}}
Machbase 9.0 commits preceding changes before executing the affected DDL statements. A `ROLLBACK`
after `TRUNCATE TABLE` does not restore rows. See [Which actions can be rolled back](/dbms-v2/tables/transaction/transaction/#ddl90)
and keep business transactions separate from schema changes.
{{< /callout >}}

<a id="design-and-operations-ref"></a>
<a id="design-and-operations-ref-2"></a>

## Design and operations {#design-and-operations}

{{< v2-cards >}}
tables/transaction/table-structure-schema|Prevent duplicate records|Automatic equipment IDs, external codes, primary keys, and UNIQUE
tables/transaction/insert-on-duplicate-key-update|Update on duplicate keys|Compare replaying a state update with incrementing a counter twice
tables/transaction/join-relational-query|Check joined row counts|Relate orders, products, payments, alarms, and readings
tables/transaction/backup-restore-mount|Check backup contents|Distinguish live and mounted data and verify a restore
{{< /v2-cards >}}

| Task | Exercise |
|---|---|
| Change a table that already contains data | [Add and drop keys and columns](/dbms-v2/tables/transaction/create-alter-drop/), [automatic numbering](/dbms-v2/sql/syntax/auto-increment-syntax/) |
| Find orders by state or period | [Filtering, sorting, aggregation and JSON](/dbms-v2/tables/transaction/query-analysis/) |
| Distinguish uniqueness constraints from search indexes | [PRIMARY KEY, UNIQUE and composite indexes](/dbms-v2/tables/transaction/index-performance/) |
| Remove only orders canceled last month | [Delete ranges and resume batches](/dbms-v2/tables/transaction/operations-lifecycle/) |
| Decide whether to retry after a lock or constraint error | [Troubleshoot by symptom](/dbms-v2/tables/transaction/constraints-errors-troubleshooting/) |

<a id="practice-environment-and-execution-scope-ref"></a>

## Practice environment and execution scope {#practice-environment-and-execution-scope}

These SQL exercises use a DBMS 9.0 Standard Edition test environment. Each topic creates its own
objects. You need privileges to create tables and indexes. The backup exercise requires additional
privileges and server paths.

Stay on one connection from BEGIN through COMMIT or ROLLBACK. For two-session exercises, follow
the indicated order for A and B. Intentional errors are separate from the successful sequence.
Before repeating an exercise, make sure its cleanup SQL ran.

TAG or LOG ingestion cannot share a transaction with changes to TRANSACTION tables. First check [the scope of reads and writes](/dbms-v2/tables/transaction/transaction/#transaction-scope-by-table-type-ref).
