---
type: docs
title: '20.6.3 TRANSACTION Feature Support'
weight: 30
toc: true
aliases:
  - /dbms-9.0/reference/support-scope-constraints/rdb/
---

{{< dbms_since "v8.7.0" >}}

Machbase TRANSACTION tables store general relational data that requires transactions. Access them
through Machbase SQL and supported drivers such as JDBC/ODBC.

> **Note**: TRANSACTION tables are supported **only in Standard Edition**. They cannot be created or used in Cluster Edition.

Unqualified `CREATE TABLE`, `CREATE TRANSACTION TABLE`, and `CREATE TXN TABLE` all create
TRANSACTION tables. Cluster Edition therefore rejects all three forms. Use
`CREATE LOG TABLE` to create LOG tables in Cluster Edition.

## SQL Feature Support

| Feature | Support | Notes |
|------|:---------:|------|
| **Basic DML** | | |
| SELECT | O | |
| INSERT | O | |
| UPDATE | O | |
| DELETE | O | |
| INSERT ... ON DUPLICATE KEY UPDATE | O | Update an existing row on a PRIMARY KEY or UNIQUE INDEX conflict |
| **Transactions** | | |
| Transaction (COMMIT/ROLLBACK) | O | plain `BEGIN`, `COMMIT`, `ROLLBACK` |
| ROLLBACK of TRANSACTION TRUNCATE | 8.7 O / 9.0 X | {{< dbms_version_status "changed" "v9.0.0" >}} 8.7 —  Treated as deletion of all rows within an explicit transaction · [9.0](../../../rdb-table-usage/transaction/#ddl90) |
| SQL savepoints | O | SAVEPOINT, ROLLBACK TO, and RELEASE inside an explicit BEGIN |
| **Queries** | | |
| Prepared Statement | O | |
| Parameter binding | O | |
| JOIN | O | Can join other table types |
| Subquery | O | |
| VIEW | O | |
| **Objects** | | |
| SEQUENCE | O | `CREATE SEQUENCE` |
| PRIMARY KEY / UNIQUE INDEX | O | Single and composite keys. Up to 16 primary-key columns |
| Secondary INDEX | O | Single-/multiple-column BTREE indexes |
| JSON path INDEX | O | `json_column->'$.path'` |
| AUTO_INCREMENT | O | Column-level PRIMARY KEY on a `LONG`/`INT64` column |
| ALTER ADD/DROP COLUMN | O | Parentheses required around column definitions |
| ALTER RENAME COLUMN / RENAME TO | O | Rename columns and tables |
| ALTER MODIFY COLUMN | X | Not supported |
| Trigger | X | Not supported |
| Stored Procedure | X | Not supported |
| Foreign Key | X | Not supported |

For `AUTO_INCREMENT`, see [AUTO_INCREMENT](/dbms/reference/sql/syntax/auto-increment-syntax/); for
upsert, see
[INSERT ON DUPLICATE KEY UPDATE](/dbms/rdb-table-usage/insert-on-duplicate-key-update/).
Append paths differ by client. Use the
[SDK Append matrix](/dbms/development-tools-integration/sdk-support-scope/#append-table-type-matrix)
as the canonical reference.


## Transaction and Concurrent Access Boundaries

An explicit `BEGIN` fixes a `REPEATABLE READ` snapshot on first data access. TRANSACTION tables in the transaction share that snapshot, and you can see your own changes. Rolling back to a savepoint keeps the snapshot.

Changes to multiple TRANSACTION tables on one connection commit or roll back as one transaction. If the commit response is lost, check the outcome by business key on a new connection before retrying.

Mixed reads with LOG, TAG, LOOKUP, and VOLATILE are supported. Writes to those table types cannot participate in a TRANSACTION transaction.

[Savepoints and transactions](../../../rdb-table-usage/transaction/#transaction-savepoints) · [Lock waits and retries](../../../rdb-table-usage/locking-conflict-timeout/)

## Related Documentation

- [Using TRANSACTION Tables](../../../rdb-table-usage/)
- [TRANSACTION DDL and DML](../../sql/syntax/)
- [SDK Feature Support](../../../development-tools-integration/sdk-support-scope/)
