---
type: docs
title: '8.9 Transactions'
weight: 90
toc: true
aliases:
  - /dbms-9.0/rdb-table-usage/transaction/
---

{{< dbms_since "v8.7.0" >}}

When a statement fails midway through several SQL operations, earlier changes do not necessarily
disappear. Ordinary constraint errors distinguish the failing statement from the entire transaction.
This section first checks COMMIT/ROLLBACK boundaries using changes within one table.

<a id="design-transaction-rdb"></a>

<a id="begin부터-종료까지-같은-연결을-사용합니다"></a>

## Run DDL inside a transaction {#ddl90}

{{< dbms_version_status "changed" "v9.0.0" >}}

> **Warning** Executing a covered DDL statement commits pending changes first. A later ROLLBACK
cannot undo that commit even if the DDL fails.

Use unused table names on a fresh Standard Edition connection. Query `doc90_tx` from another
connection after the first INSERT and again after CREATE. The first row becomes visible after
CREATE.

```sql
CREATE TRANSACTION TABLE doc90_tx (id INTEGER PRIMARY KEY, v INTEGER);
BEGIN;
INSERT INTO doc90_tx VALUES (1, 10);
CREATE LOG TABLE doc90_event (id INTEGER);
INSERT INTO doc90_tx VALUES (2, 20);
ROLLBACK;
SELECT * FROM doc90_tx ORDER BY id;
SELECT COUNT(*) FROM doc90_event;
```

The first query returns only `(1, 10)`. The new table exists with zero rows. DDL is committed and
work continues within the same BEGIN. ROLLBACK undoes only the second INSERT.

### When the table already exists

Continue on the same connection. Run the remaining statements after the intentional `ERR-02024`.

```sql
BEGIN;
INSERT INTO doc90_tx VALUES (3, 30);
CREATE LOG TABLE doc90_event (id INTEGER);
ROLLBACK;
SELECT * FROM doc90_tx ORDER BY id;
```

Rows 1 and 3 remain. Inspect both data and schema from another connection before retrying.

```sql
DROP TABLE doc90_event;
DROP TABLE doc90_tx;
```

### Rejection before commit and recovery

An active SAVEPOINT (2857), open cursor (2858) or open APPEND (2859) prevents the initial commit.
Release savepoints and close resources before continuing. If resumption fails (2860), discard the
pooled connection and inspect the outcome on a fresh one.

[9.0 migration](../../reference/support-scope-constraints/compatibility-version/#upgrade90)

ROLLBACK TO SAVEPOINT retains the savepoint. Releasing all savepoints and executing DDL immediately
commits previous work. Use a full rollback first if the intent is to discard it. Preparation alone
does not open a result cursor. Drain or close JDBC ResultSet and close APPEND even after flushing
it.

### Retry by execution stage {#ddl-outcome}

Enable `DETAILED_ERRORS` on the connection and inspect the call that failed. A duplicate object
error can include this suffix.

```text
[IMPLICIT_COMMIT=completed DDL_COMPLETED=false TRANSACTION_RESUMED=true]
```

The prior changes committed, the DDL failed and the transaction resumed. Missing fields leave the
commit outcome uncertain.

| Failure stage | Earlier DML and recovery |
|---|---|
| Statement count or syntax | Uncommitted. Correct SQL or roll back |
| SAVEPOINT, cursor, APPEND | Uncommitted. Release resources before retrying |
| Prior COMMIT fails | DDL never starts. Check the commit outcome |
| Duplicate, missing object or permission at execution | Committed. Retry only the DDL |
| Lock timeout or cancellation | A prior commit persists. Inspect rows and objects |
| Lost response | Reconnect and verify both outcomes |

After DDL, work continues in a new storage transaction. Locks and read snapshots can change even
when the BEGIN time stays fixed. Equal NOW() values do not establish a common commit. Fetching,
closing a cursor and releasing a statement do not trigger a DDL commit by themselves.

### SAVEPOINT, DELETE, TRUNCATE {#ddl-lab}

Use fresh names on Standard Edition. Send one statement at a time on the same connection and
continue after the expected errors. Another connection cannot see row 1 until CREATE runs.

**A**

```sql
CREATE TRANSACTION TABLE MB90_D49 (
    id INTEGER PRIMARY KEY,
    v INTEGER
);
BEGIN;
INSERT INTO MB90_D49 VALUES (1, 10);
```

**B** — zero rows

```sql
SELECT id, v FROM MB90_D49 ORDER BY id;
```

**A**

```sql
CREATE TABLE MB90_N49 (id INTEGER);
INSERT INTO MB90_D49 VALUES (2, 20);
```

**B** — Row 1 and an empty table are visible. Only A can see row 2.

```sql
SELECT id, v FROM MB90_D49 ORDER BY id;
SELECT COUNT(*) FROM MB90_N49;
```

**A**

```sql
ROLLBACK;
SELECT id, v FROM MB90_D49 ORDER BY id;
SELECT COUNT(*) FROM MB90_N49;
```

Row 1 and an empty table remain. Duplicate error 2024 occurs after row 3 commits. Syntax error 2010
occurs before row 4 commits.

```sql
ALTER SESSION SET DETAILED_ERRORS = ON;
BEGIN;
INSERT INTO MB90_D49 VALUES (3, 30);
CREATE TABLE MB90_N49 (id INTEGER);
ROLLBACK;
SELECT id FROM MB90_D49 ORDER BY id;
BEGIN;
INSERT INTO MB90_D49 VALUES (4, 40);
CREATE TABLE MB90_INVALID49 (id INTEGER, ;
ROLLBACK;
SELECT id FROM MB90_D49 ORDER BY id;
```

A time zone change does not commit. An active savepoint rejects TRUNCATE with 2857. After each
rollback only rows 1 and 3 remain.

```sql
BEGIN;
INSERT INTO MB90_D49 VALUES (5, 50);
ALTER SESSION SET TIMEZONE = 'UTC';
ROLLBACK;
SELECT id FROM MB90_D49 ORDER BY id;
BEGIN;
INSERT INTO MB90_D49 VALUES (6, 60);
SAVEPOINT s1;
TRUNCATE TABLE MB90_D49;
ROLLBACK TO SAVEPOINT s1;
RELEASE SAVEPOINT s1;
ROLLBACK;
SELECT id FROM MB90_D49 ORDER BY id;
```

DELETE leaves zero rows and rollback restores two. `IF NOT EXISTS` commits row 9 even when no object
is created. After TRUNCATE only the final INSERT rolls back, leaving zero rows.

```sql
BEGIN;
DELETE FROM MB90_D49;
SELECT COUNT(*) FROM MB90_D49;
ROLLBACK;
SELECT COUNT(*) FROM MB90_D49;
BEGIN;
INSERT INTO MB90_D49 VALUES (9, 90);
CREATE TABLE IF NOT EXISTS MB90_N49 (id INTEGER);
ROLLBACK;
SELECT id FROM MB90_D49 ORDER BY id;
BEGIN;
INSERT INTO MB90_D49 VALUES (7, 70);
TRUNCATE TABLE MB90_D49;
INSERT INTO MB90_D49 VALUES (8, 80);
ROLLBACK;
SELECT COUNT(*) FROM MB90_D49;
ALTER SESSION SET DETAILED_ERRORS = OFF;
DROP TABLE MB90_N49;
DROP TABLE MB90_D49;
```

### Reference time across DDL

```sql
BEGIN;
SELECT NOW() AS tx_start, STATEMENT_TIMESTAMP() AS stmt_start;
CREATE TABLE MB90_clock49 (
    id INTEGER PRIMARY KEY,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO MB90_clock49(id) VALUES (1);
SELECT created_at = NOW() AS same_start,
       NOW() = TRANSACTION_TIMESTAMP() AS same_tx
FROM MB90_clock49;
ROLLBACK;
SELECT COUNT(*) FROM MB90_clock49;
DROP TABLE MB90_clock49;
```

Both comparisons are true. Work after DDL keeps the original BEGIN time. ROLLBACK removes the insert
and leaves an empty table. End the explicit block with COMMIT or ROLLBACK.

### Write scope and recovery

In a Standard transaction LOG inserts may return 2387. TAG, LOOKUP and VOLATILE writes may return
2388. Permission to change a schema does not make row writes transactional.

After cancellation or disconnection, retain the error number and diagnostics without sensitive
values. Check rows by key and inspect tables, columns, indexes and privileges from another
connection. In Cluster verify on another Broker without repeating COMMIT per node. Resume at the
first unapplied step.

## Executing Transactions

```sql
CREATE TRANSACTION TABLE ch8_tx (
    item_id LONG PRIMARY KEY,
    qty     INTEGER NOT NULL
);
INSERT INTO ch8_tx VALUES (1, 10);
INSERT INTO ch8_tx VALUES (2, 20);

BEGIN;
UPDATE ch8_tx SET qty = qty - 3 WHERE item_id = 1 AND qty >= 3;
UPDATE ch8_tx SET qty = qty + 3 WHERE item_id = 2;
SELECT item_id, qty FROM ch8_tx ORDER BY item_id;
ROLLBACK;

SELECT item_id, qty FROM ch8_tx ORDER BY item_id;
```

Inside the transaction, values are 7 and 23; after ROLLBACK, they are 10 and 20. The application
must verify that each UPDATE affected the expected one row. Updating 0 rows because a predicate does
not match is not an SQL error, so the database does not automatically identify business failure.

The following successful exercise commits the same changes.

```sql
BEGIN;
UPDATE ch8_tx SET qty = qty - 3 WHERE item_id = 1 AND qty >= 3;
UPDATE ch8_tx SET qty = qty + 3 WHERE item_id = 2;
COMMIT;
SELECT item_id, qty FROM ch8_tx ORDER BY item_id;
```

Committed values are 7 and 23. Start an explicit transaction with BEGIN on the same connection. Without an explicit transaction, TRANSACTION DML is processed statement
by statement. Check driver autocommit and transaction APIs separately.

## Roll back part of a transaction {#transaction-savepoints}

{{< dbms_since "v9.0.0" >}}

```bnf
savepoint_stmt ::= 'SAVEPOINT' name
rollback_to_stmt ::= 'ROLLBACK' 'TO' [ 'SAVEPOINT' ] name
release_stmt ::= 'RELEASE' [ 'SAVEPOINT' ] name
```

In Standard Edition, issue an explicit `BEGIN` and then `SAVEPOINT name` on the same connection.
`ROLLBACK TO [SAVEPOINT] name` reverses later changes, retains the target savepoint, and removes later savepoints.
`RELEASE [SAVEPOINT] name` removes the target and later savepoints. The transaction continues.
The most recent savepoint wins when names match. Releasing it exposes the earlier savepoint of the same name.
`COMMIT` or a full `ROLLBACK` clears all savepoints.

Close open cursors and APPEND handles before running savepoint commands. Active user savepoints block DDL before it changes anything.
Close TRANSACTION APPEND before `BEGIN`, `COMMIT`, or a full `ROLLBACK` as well.

```sql
CREATE TRANSACTION TABLE tx_savepoint_lab (id INTEGER PRIMARY KEY, qty INTEGER);
BEGIN;
INSERT INTO tx_savepoint_lab VALUES (1, 10);
SAVEPOINT before_trial;
UPDATE tx_savepoint_lab SET qty = 99 WHERE id = 1;
INSERT INTO tx_savepoint_lab VALUES (2, 20);
ROLLBACK TO SAVEPOINT before_trial;
RELEASE SAVEPOINT before_trial;
COMMIT;
SELECT id, qty FROM tx_savepoint_lab ORDER BY id;
DROP TABLE tx_savepoint_lab;
```

The result is one row, (1, 10).

<a id="문장-오류-뒤에도-앞선-변경은-남아-있을-수-있습니다"></a>

## Statement Errors and Rollback

This exercise demonstrates error handling. The duplicate INSERT intentionally fails. If the SQL tool
stops on error, ensure ROLLBACK is executed on the same connection.

```sql
BEGIN;
UPDATE ch8_tx SET qty = 100 WHERE item_id = 1;
```

```sql
-- Expected failure: duplicate item_id
INSERT INTO ch8_tx VALUES (1, 999);
```

```sql
SELECT item_id, qty FROM ch8_tx ORDER BY item_id;
ROLLBACK;
SELECT item_id, qty FROM ch8_tx ORDER BY item_id;
```

The first query shows 100 and 23; after ROLLBACK, 7 and 23. An ordinary constraint error rolls back
the failing statement, but earlier successful statements remain in the transaction. The application
must choose ROLLBACK to cancel the whole business operation. Continuing is not possible after every
error: a rollback-only state entered during recovery must be ended with ROLLBACK.

<a id="truncate도-테이블-타입에-따라-다릅니다"></a>

## TRUNCATE and Rollback

```sql
BEGIN;
TRUNCATE TABLE ch8_tx;
SELECT COUNT(*) AS during_truncate FROM ch8_tx;
ROLLBACK;
SELECT COUNT(*) AS after_rollback FROM ch8_tx;
```

{{< dbms_version_status "changed" "v9.0.0" >}}

In 9.0 both counts are zero. ROLLBACK cannot undo TRUNCATE. Use DELETE on a TRANSACTION table and avoid subsequent DDL when you need to reverse a deletion.

**8.7** — Results are 0 and 2. TRANSACTION TRUNCATE deletes all rows as part of an explicit
transaction. Distinguish this from LOG/TAG cleanup and schema changes such as CREATE/ALTER/DROP.
Perform schema operations outside business transactions.

[9.0 migration](../../reference/support-scope-constraints/compatibility-version/#upgrade90)

<a id="다른-테이블-조회와-쓰기의-경계가-다릅니다"></a>

## Transaction Scope by Table Type

Queries and mixed joins involving LOG, TAG, LOOKUP, and VOLATILE are allowed during an active
TRANSACTION transaction. Writes to those types cannot be grouped into the same transaction.
Permitted reads do not give those types the same snapshot/rollback guarantees as TRANSACTION. Design
consistency between source ingestion and business-state changes separately.

An explicit `BEGIN` fixes a `REPEATABLE READ` snapshot on first data access. TRANSACTION tables in the transaction share that snapshot, and you can see your own changes. Rolling back to a savepoint keeps the snapshot.
[Locks and retries](../locking-conflict-timeout/) has a two-connection exercise.

<a id="여러-테이블과-장애-시-커밋을-구분하세요"></a>

## Multitable Commit and Failures

Changes to multiple TRANSACTION tables on one connection commit or roll back as one transaction. If the commit response is lost, check the outcome by business key on a new connection before retrying.

<a id="열린-결과-집합을-닫고-종료합니다"></a>

## Cursors and Transaction Termination

Open TRANSACTION cursors can cause COMMIT/ROLLBACK to fail with Resource busy. Close SDK result
sets/statements, then retry the termination command. Disconnecting rolls back uncommitted changes,
but the client must separately establish whether the server had already committed before the
connection was lost.

```sql
DROP TABLE ch8_tx;
```

Do not wait for external APIs or long computations inside BEGIN. Keep transactions short and
distinguish retrying an operation from first checking its result to make operational decisions
clearer.
