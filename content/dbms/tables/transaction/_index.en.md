---
type: dbms
title: TRANSACTION tables
weight: 40
toc: true
description: Practice business keys, state changes, transactions, conflict retries, and recovery in Standard Edition.
nextstep: tables/transaction/overview-use-criteria
aliases:
  - /dbms/rdb-table-usage/
  - /dbms-9.0/rdb-table-usage/
---

{{< dbms_since "v8.7.0" >}}

A **TRANSACTION table** lets you treat related changes as a unit of work. Within a transaction,
use `COMMIT` to make those changes permanent together or `ROLLBACK` to undo them before
committing.

A maintenance job uses 3 parts. If inventory decreases without a work record, the stock count cannot
be reconciled. In **Standard Edition**, store inventory and work records in TRANSACTION tables.
Check both changes on the same connection, then commit or roll them back together.

{{< dbms-path "Inventory update exercise" "[Deduct 3 units](/dbms/tables/transaction/overview-use-criteria/)" "[Check affected rows](/dbms/tables/transaction/data-input-mutation/)" "[Commit or roll back](/dbms/tables/transaction/transaction/)" "[Check two connections](/dbms/tables/transaction/locking-conflict-timeout/)" >}}

{{< callout type="warning" >}}
Machbase 9.0 commits preceding changes before executing the affected DDL statements. A `ROLLBACK`
after `TRUNCATE TABLE` does not restore rows. See [Which actions can be rolled back](/dbms/tables/transaction/transaction/#ddl90)
and keep business transactions separate from schema changes.
{{< /callout >}}

<a id="design-and-operations-ref"></a>
<a id="design-and-operations-ref-2"></a>

## Design and operations {#design-and-operations}

{{< dbms-cards >}}
tables/transaction/table-structure-schema|Prevent duplicate records|Automatic equipment IDs, external codes, primary keys, and UNIQUE
tables/transaction/insert-on-duplicate-key-update|Update on duplicate keys|Compare replaying a state update with incrementing a counter twice
tables/transaction/join-relational-query|Check joined row counts|Relate orders, products, payments, alarms, and readings
tables/transaction/backup-restore-mount|Check backup contents|Distinguish live and mounted data and verify a restore
{{< /dbms-cards >}}

| Task | Exercise |
|---|---|
| Change a table that already contains data | [Add and drop keys and columns](/dbms/tables/transaction/create-alter-drop/), [automatic numbering](/dbms/sql/syntax/auto-increment-syntax/) |
| Find orders by state or period | [Filtering, sorting, aggregation and JSON](/dbms/tables/transaction/query-analysis/) |
| Distinguish uniqueness constraints from search indexes | [PRIMARY KEY, UNIQUE and composite indexes](/dbms/tables/transaction/index-performance/) |
| Remove only orders canceled last month | [Delete ranges and resume batches](/dbms/tables/transaction/operations-lifecycle/) |
| Decide whether to retry after a lock or constraint error | [Troubleshoot by symptom](/dbms/tables/transaction/constraints-errors-troubleshooting/) |
| Adjust memory use on an edge server | [Configure the TRANSACTION shared buffer](/dbms/reference/configuration/configuration/#tx-table-buffer-size) and compare it with the idle read session pool |

<a id="practice-environment-and-execution-scope-ref"></a>

## Practice environment and execution scope {#practice-environment-and-execution-scope}

These SQL exercises use a DBMS 9.0 Standard Edition test environment. Each topic creates its own
objects. You need privileges to create tables and indexes. The backup exercise requires additional
privileges and server paths.

Stay on one connection from BEGIN through COMMIT or ROLLBACK. For two-session exercises, follow
the indicated order for A and B. Intentional errors are separate from the successful sequence.
Before repeating an exercise, make sure its cleanup SQL ran.

TAG or LOG ingestion cannot share a transaction with changes to TRANSACTION tables. First check [the scope of reads and writes](/dbms/tables/transaction/transaction/#transaction-scope-by-table-type-ref).
