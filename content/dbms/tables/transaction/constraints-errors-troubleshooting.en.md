---
type: dbms
title: Diagnose TRANSACTION errors and plan retries
weight: 80
toc: true
description: Check existing rows and transaction state after a failed CREATE, uniqueness violation, lock conflict, or lost connection.
nextstep: tables/transaction/locking-conflict-timeout
aliases:
  - /dbms/rdb-table-usage/constraints-errors-troubleshooting/
  - /dbms-9.0/rdb-table-usage/constraints-errors-troubleshooting/
---

{{< dbms_since "v8.7.0" >}}

Resubmitting the same input after an error may deduct stock a second time. First identify the failed
statement and check which business keys are already stored.

| Symptom | What to check |
|---|---|
| Rejected during table creation | [Edition and supported syntax](#limitations-rdb-edition) |
| Duplicate key or NULL error | [Constraint violations and data that remains](#constraint-errors-and-data-preservation-ref) |
| `Resource busy` or timeout | [Locks, read visibility and open cursors](/dbms/tables/transaction/locking-conflict-timeout/) |
| Earlier changes survive a failed DDL statement | [Prior commit and failure stage](/dbms/tables/transaction/transaction/#ddl-outcome) |
| No response to COMMIT | Use a new connection to check the actual outcome by the same business key before retrying |

<a id="limitations-rdb-edition"></a>

<a id="feature-support-ref"></a>

## Feature support {#feature-support}

TRANSACTION is Standard Edition only. Cluster rejects CREATE TABLE, CREATE TRANSACTION TABLE, and
CREATE TXN TABLE. Specify CREATE LOG TABLE explicitly for LOG.

| Requirement | Support or alternative |
|---|---|
| General SELECT/INSERT/UPDATE/DELETE | Supported. Changes without WHERE affect all rows. |
| PRIMARY KEY | One per table, up to 16 columns |
| Single/composite UNIQUE INDEX | Supported. Create the index separately after the table. |
| Inline column UNIQUE | Use CREATE UNIQUE INDEX |
| FOREIGN KEY, Trigger, Stored Procedure | Unsupported |
| BEGIN, COMMIT, ROLLBACK | SQL savepoints available inside an explicit transaction |
| ADD, DROP, RENAME COLUMN, RENAME TO | Check supported conditions |
| MODIFY COLUMN | Unsupported |
| Append | Check the documented API and batch boundaries for each SDK. |
| TAG METADATA/BASETIME/BASEDISTANCE | Not applicable to TRANSACTION |

LOOKUP can support small reference-data changes in Cluster, but is not a complete replacement for
explicit relational transactions. Separate requirements appropriately, such as LOG/TAG for source
events and another RDBMS for relational transactions.

<a id="diagnosis-by-error-ref"></a>

## Diagnosis by error {#diagnosis-by-error}

| Symptom | What to check | Next action |
|---|---|---|
| ERR-01418 uniqueness violation | PK and UNIQUE keys and existing data | Correct input or review UPSERT rules |
| NOT NULL violation | Omitted values, NULL, empty strings, and DEFAULT | Check input and constraints |
| UPDATE affects 0 rows | Key and current-state predicates | Check whether the record is missing or has already been processed. |
| Resource busy | Other writers, stale read snapshots, and open cursors | Wait, restart the transaction, or close cursors as appropriate |
| COMMIT/ROLLBACK is busy | Open result sets on the same connection | Close result sets and retry COMMIT or ROLLBACK |
| Subsequent SQL is rejected after an error | Rollback-only state | ROLLBACK and start a new operation |
| DDL fails | Referencing indexes, VIEWs and active transactions | Adjust dependencies and timing |
| Mounted values differ from expectations | Mount, owner, and table names | Distinguish production from backup data |

Even Resource busy errors can require different retry strategies. For a detailed two-connection
exercise, see [Locks and conflict retries](/dbms/tables/transaction/locking-conflict-timeout/).
Avoid retrying simply because an error message contains TRANSACTION.

<a id="constraint-errors-and-data-preservation-ref"></a>

## Constraint errors and data preservation {#constraint-errors-and-data-preservation}

```sql
CREATE TRANSACTION TABLE ch8_error (
    id    LONG PRIMARY KEY,
    code  VARCHAR(32) NOT NULL,
    value INTEGER
);
CREATE UNIQUE INDEX ch8_error_code ON ch8_error(code);
INSERT INTO ch8_error VALUES (1, 'A', 10);
```

Each optional example below intentionally fails. Run only the statement being checked, separately
from normal SQL.

```sql
-- Duplicate PRIMARY KEY
INSERT INTO ch8_error VALUES (1, 'B', 20);
-- Duplicate UNIQUE key
INSERT INTO ch8_error VALUES (2, 'A', 20);
-- Required-value violation
INSERT INTO ch8_error VALUES (3, NULL, 30);
-- Unsupported schema change
ALTER TABLE ch8_error MODIFY COLUMN (code VARCHAR(64));
```

```sql
SELECT id, code, value FROM ch8_error ORDER BY id;
DROP TABLE ch8_error;
```

The last query returns only (1, A, 10). The failed statement leaves the preceding state intact.
Earlier successful statements in the BEGIN block are not automatically undone. Compare the examples
in [Transactions](/dbms/tables/transaction/transaction/).

<a id="collect-diagnostic-information-ref"></a>

## Collect diagnostic information {#collect-diagnostic-information}

Collect the server version and edition, DDL and index definitions, SQL executed, error code and
full message, and actual affected row counts. For connection errors, include the times of the COMMIT
request and response and the business key. Remove passwords, personal information and sensitive
business values. Share only the minimal sample needed to reproduce the issue.

Do not repair by editing internal storage files or recreating production tables. Establish the cause
and whether changes were applied first to reduce data loss.
