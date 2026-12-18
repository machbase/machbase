---
type: dbms-v2
title: "TRANSACTION table feature support"
weight: 30
toc: true
original: /dbms/reference/support-scope-constraints/rdb/
description: "Check where your client starts and ends transactions before committing a set of changes together."
---

{{< dbms_since "v8.7.0" >}}

To complete a work order and reduce parts inventory in one transaction, both targets must be **TRANSACTION tables in Standard Edition**. On the same connection, run `BEGIN`, make both changes and check both results before issuing `COMMIT` or `ROLLBACK`. You can use SQL and supported JDBC or ODBC drivers.

| Task | What to look up in the table | Effect |
|---|---|---|
| Roll back changes to both inventory and the work order. | Explicit transactions | Undo both table changes in the same transaction. |
| Retry only the work order update. | [Savepoints](/dbms-v2/tables/transaction/transaction/#transaction-savepoints) | In 9.0, undo only the changes after the savepoint. |
| Delete all rows and keep the option to undo. | Difference between DELETE and TRUNCATE | In 9.0, use DELETE in an explicit transaction. |
| Generate work order numbers automatically. | [AUTO_INCREMENT](/dbms-v2/sql/syntax/auto-increment-syntax/) | Omit the single LONG or INT64 primary key to generate a new number. |

In 8.5, `CREATE TABLE` without a table type created a LOG table. From 8.7, `CREATE TABLE`, `CREATE TRANSACTION TABLE` and `CREATE TXN TABLE` all create TRANSACTION tables. Cluster rejects all three forms. To create LOG, explicitly specify `CREATE LOG TABLE`.

## SQL feature support {#sql-feature-support}

| Feature | Support | Notes |
|------|:---------:|------|
| **Basic DML** | | |
| SELECT | O | |
| INSERT | O | |
| UPDATE | O | |
| DELETE | O | |
| INSERT ... ON DUPLICATE KEY UPDATE | O | Update an existing row on a PRIMARY KEY or UNIQUE INDEX conflict. |
| **Transactions** | | |
| Transaction (COMMIT/ROLLBACK) | O | `BEGIN`, `COMMIT` and `ROLLBACK` on the same connection |
| ROLLBACK of TRANSACTION TRUNCATE | 8.7 O / 9.0 X | {{< dbms_version_status "changed" "v9.0.0" >}} 8.7 — Treated as deletion of all rows within an explicit transaction · [9.0](/dbms-v2/tables/transaction/transaction/#ddl90) |
| SQL savepoints | O | {{< dbms_since "v9.0.0" >}} SAVEPOINT, ROLLBACK TO and RELEASE within an explicit BEGIN |
| **Queries** | | |
| Prepared Statement | O | |
| Parameter binding | O | |
| JOIN | O | Can join other table types |
| Subquery | O | |
| VIEW | O | |
| **Objects** | | |
| SEQUENCE | X | Standalone `CREATE SEQUENCE` syntax is unavailable. See the separate SEQUENCE column property on LOOKUP tables. |
| PRIMARY KEY / UNIQUE INDEX | O | Single and composite keys. Up to 16 primary-key columns |
| Secondary INDEX | O | Single-column and composite BTREE indexes |
| JSON path INDEX | O | `json_column->'$.path'` |
| AUTO_INCREMENT | O | Column-level PRIMARY KEY on a `LONG`/`INT64` column |
| ALTER ADD/DROP COLUMN | O | Parentheses required around column definitions |
| ALTER RENAME COLUMN / RENAME TO | O | Rename columns and tables |
| ALTER MODIFY COLUMN | X | Not supported |
| Trigger | X | Not supported |
| Stored Procedure | X | Not supported |
| Foreign Key | X | Not supported |

On LOOKUP tables, declare a [SEQUENCE column](/dbms-v2/tables/lookup/sequence-column/) with `PROPERTY(SEQUENCE=...)` to issue numbers with `NEXTVAL`. Both the declaration and insertion syntax differ from [AUTO_INCREMENT](/dbms-v2/sql/syntax/auto-increment-syntax/) on TRANSACTION tables.

To update values when a key already exists, see [INSERT ON DUPLICATE KEY UPDATE](/dbms-v2/tables/transaction/insert-on-duplicate-key-update/). Check `INSERT` and SDK Append support separately in the [Append support matrix by language](/dbms-v2/connect/sdk-support-scope/#append-table-type-matrix).

## Transaction and concurrent access boundaries {#transaction-and-concurrent-access-boundaries}

{{< dbms_since "v9.0.0" >}}

Suppose you update a work order, add a column and finally call `ROLLBACK`. If adding the column commits preceding changes first, the work order update remains. Even an error in the DDL can leave earlier changes committed. See [Compare state at each step](/dbms-v2/architecture/visibility/) and [Checks by failure stage](/dbms-v2/tables/transaction/transaction/#ddl-outcome).

After an explicit `BEGIN`, the first access to TRANSACTION data fixes the read point for `REPEATABLE READ`. TRANSACTION tables in that transaction share this point, and the transaction can also see its own changes. Rolling back to a savepoint leaves the read point unchanged.

Commit or roll back changes to multiple TRANSACTION tables as one transaction on the same connection. If you did not receive the commit response, check the outcome by business key on a new connection before retrying.

Mixed reads with LOG, TAG, LOOKUP, and VOLATILE are supported. Writes to those table types cannot participate in a TRANSACTION transaction.

[Savepoints and transactions](/dbms-v2/tables/transaction/transaction/#transaction-savepoints) · [Lock waits and retries](/dbms-v2/tables/transaction/locking-conflict-timeout/)

## Related documentation {#related-documentation}

- [TRANSACTION Table Usage](/dbms-v2/tables/transaction/)
- [TRANSACTION DDL and DML](/dbms-v2/sql/syntax/)
- [SDK Feature Support](/dbms-v2/connect/sdk-support-scope/)
