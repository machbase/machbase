---
type: dbms
title: COMMIT, ROLLBACK, and DDL boundaries
weight: 90
toc: true
description: Commit or undo related quantity changes and review savepoints, statement failures, implicit commits before DDL, and TRUNCATE.
nextstep: tables/transaction/locking-conflict-timeout
aliases:
  - /dbms/rdb-table-usage/transaction/
  - /dbms-9.0/rdb-table-usage/transaction/
---

{{< dbms_since "v8.7.0" >}}

The second of two quantity updates failed. To undo the earlier change too, run `ROLLBACK` on the
same connection. Already committed changes remain in place. Check which statement failed and in
what order the statements ran.

{{< dbms-path "Change two quantities together" "BEGIN" "Update both rows" "Check affected rows" "COMMIT or ROLLBACK" >}}

| Scenario | Exercise |
|---|---|
| Roll back or commit both changes | Change 10 and 20 to 7 and 23 in `ch8_tx` below |
| Undo only some changes | Undo only the test changes after the [SAVEPOINT](#transaction-savepoints) |
| Duplicate key error | Distinguish [statement failure from full rollback](#statement-errors-and-rollback-ref) |
| Delete every row | Check [TRUNCATE behavior by version](#truncate-and-rollback-ref) |
| In 9.0 an earlier row remains after DDL fails | Check for a prior commit in [Actions by failure stage](#ddl-outcome) |

Use an isolated **Standard Edition** practice environment. In 9.0, the affected DDL commits earlier
changes before it runs. Complete the basic quantity example, then start the [DDL exercise](#ddl90)
on a new connection.

<a id="design-transaction-rdb"></a>

<a id="run-a-transaction-ref"></a>

## Run a transaction {#run-a-transaction}

{{< sql_syntax name="transaction" >}}

Subtract 3 from part 1 and add 3 to part 2. First roll back the whole change, then repeat it and
commit. Stay on the same connection and avoid creating any new tables during the exercise.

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

The quantities are 7 and 23 inside the transaction, then 10 and 20 after ROLLBACK. The application
must check that both UPDATE statements affected exactly 1 row each. Updating 0 rows because no
predicate matched is valid SQL, so the database cannot infer a business failure automatically.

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

| Step | Quantity for ID 1 | Quantity for ID 2 | What to check |
|---|---|---|---|
| Start | 10 | 20 | The two rows total 30 |
| Immediately after both changes | 7 | 23 | Uncommitted values are visible on the same connection |
| After `ROLLBACK` | 10 | 20 | Undo both changes together |
| Repeat the changes and `COMMIT` | 7 | 23 | Commit both changes together |

## Roll back to a savepoint {#transaction-savepoints}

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

The row inserted before the savepoint remains. Only the change to 99 and the insertion of row 2
after the savepoint are undone. `RELEASE SAVEPOINT` removes the savepoint. The final `COMMIT` makes
the changes permanent.

<a id="statement-errors-and-rollback-ref"></a>

## Statement errors and rollback {#statement-errors-and-rollback}

Continue with `ch8_tx` from the first exercise. Verify that the starting quantities are 7 and 23.

This exercise demonstrates error handling. The duplicate INSERT intentionally fails. If the SQL tool
stops on error, ensure ROLLBACK is executed on the same connection.

```sql
BEGIN;
UPDATE ch8_tx SET qty = 100 WHERE item_id = 1;
```

```sql
-- Duplicate item_id makes this fail.
INSERT INTO ch8_tx VALUES (1, 999);
```

```sql
SELECT item_id, qty FROM ch8_tx ORDER BY item_id;
ROLLBACK;
SELECT item_id, qty FROM ch8_tx ORDER BY item_id;
```

The first query shows 100 and 23. After ROLLBACK, the values are 7 and 23. An ordinary constraint
violation reverses the failed statement. Earlier successful changes remain in the transaction,
so the application must issue ROLLBACK to undo the whole operation. Some errors prevent further
work. If recovery leaves the transaction in a rollback-only state, end it with ROLLBACK.

### Recover a transaction after canceling a query {#cancel-recovery}

{{< dbms-path "Recovery after cancellation" "Wait for the call" "Close results" "Roll back if needed" "Open a new cursor" >}}

Keep the connection open until the original call returns. `ERR-03027` indicates cancellation. An interrupted read in an explicit transaction may require cleanup even if the connection stays open.

| Diagnostic | Recovery |
|---|---|
| `ERR-02365` | Close cursors and roll back fully or to a pre-existing savepoint. Ordinary SQL and COMMIT fail until recovery. |
| `ERR-02366` | On transaction cleanup failure, close results and run a full `ROLLBACK`. If it persists, discard the connection and check server logs. |
| `ERR-02367` | Stop fetching the invalidated cursor and rerun the SELECT after recovery. |

If you set `SAVEPOINT BEFORE_ANALYSIS` before the query, issue `ROLLBACK TO SAVEPOINT BEFORE_ANALYSIS` on the same connection after `ERR-02365`. Verify earlier changes before deciding whether to commit.

<a id="truncate-and-rollback-ref"></a>

## TRUNCATE and rollback {#truncate-and-rollback}

{{< callout type="warning" >}}
The code below **deletes every row** in `ch8_tx`. In 9.0 the table stays empty after `ROLLBACK`.
For a reversible operation, use `DELETE` and avoid the affected DDL until the transaction ends.
{{< /callout >}}

```sql
BEGIN;
TRUNCATE TABLE ch8_tx;
SELECT COUNT(*) AS during_truncate FROM ch8_tx;
ROLLBACK;
SELECT COUNT(*) AS after_rollback FROM ch8_tx;
```

{{< dbms_version_status "changed" "v9.0.0" >}}

| Server | Immediately after `TRUNCATE` | After `ROLLBACK` | Reason |
|---|---|---|---|
| 9.0 | 0 rows | 0 rows | Deleting every row in the TRANSACTION table is committed |
| 8.7 | 0 rows | 2 rows | Deleting every row inside an explicit transaction can be rolled back |

This comparison applies only to TRANSACTION tables. Check deletion ranges for [LOG](/dbms/tables/log/)
and [TAG](/dbms/tables/tag/) separately. The [DELETE and TRUNCATE comparison](#ddl-lab) below
shows which deletion you can undo.

[Migration guide](/dbms/reference/support-scope-constraints/compatibility-version/#upgrade90)

## Run DDL inside a transaction {#ddl90}

{{< dbms_version_status "changed" "v9.0.0" >}}

> **Warning** The affected DDL commits earlier changes before it runs. Even if the DDL statement fails, ROLLBACK cannot undo rows that have already committed.

{{< dbms-figure "transaction" >}}

In the diagram, A is row 1 and B is row 2 in `doc90_tx` below. Create `doc90_event` between the
two inserts. To inspect each step, see [When values become visible before and after DDL](/dbms/architecture/visibility/).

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

Only `(1, 10)` remains in the first result, and the new table has 0 rows. The DDL commits. You
can continue making changes within the same BEGIN. The final ROLLBACK undoes only the second INSERT.

### When the table already exists {#when-the-table-already-exists}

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

### Rejection before commit and recovery {#rejection-before-commit-and-recovery}

A rejection for an active SAVEPOINT (2857), open cursor (2858) or open APPEND (2859) occurs before
the preceding changes commit. Release the savepoints and close the cursor and APPEND, then decide
whether to continue. If transaction resumption fails (2860), remove the connection from the pool
and verify the outcome on a new connection.

[Migration guide](/dbms/reference/support-scope-constraints/compatibility-version/#upgrade90)

ROLLBACK TO SAVEPOINT retains the savepoint. Running DDL after you RELEASE all savepoints immediately
commits earlier changes. If you want to discard them, run a full ROLLBACK first. Preparing a statement
alone does not open a cursor. Read a JDBC ResultSet to the end or close it. For APPEND, call Close
even after Flush.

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
| Statement count or syntax | Still uncommitted. Correct the SQL or roll back. |
| SAVEPOINT, cursor, APPEND | Still uncommitted. Release resources before retrying. |
| Prior COMMIT fails | DDL never starts. Check the commit outcome |
| Duplicate or missing object, or a permission error | If execution has started, earlier DML is committed. Retry only the DDL. |
| Lock timeout or cancellation | A prior commit persists. Inspect rows and objects |
| Connection lost before receiving the response | Reconnect and verify both outcomes |

Work after DDL runs in a new storage transaction. The locks and read snapshot can change even though
the reference time of BEGIN is unchanged. Matching NOW() values alone cannot establish that two
rows were committed together. FETCH, closing a cursor and releasing a prepared statement do not
trigger a prior commit by themselves.

### SAVEPOINT, DELETE, TRUNCATE {#ddl-lab}

This exercise changes `DETAILED_ERRORS` and `TIMEZONE`. Use a practice connection that serves no
live requests. Afterward, close the session or restore the original settings.

| Case to check | Rows remaining after rollback |
|---|---|
| Table creation succeeds | Row 1 remains, later insertion of row 2 undone |
| Create again with the same name | Row 3 also remains because earlier changes committed |
| SQL syntax error | Row 4 undone because rejection preceded the commit |
| Change the time zone or run `TRUNCATE` with a savepoint present | Rows 5 and 6 undone in the respective cases |
| Roll back after `DELETE` | Rows 1 and 3 remain |
| Run `CREATE TABLE IF NOT EXISTS` on an existing table | Row 9 committed |
| Insert row 8 after `TRUNCATE` and roll back | Earlier rows deleted and row 8 undone, leaving 0 rows |

**Open two independent connections to the same Standard Edition database.** In a clean environment
after the preceding exercise, check that neither `MB90_D49` nor `MB90_N49` exists.

| Connection | Task | Caution |
|---|---|---|
| A | Create a table, insert rows and roll back | Continue on the same connection for all steps labeled A. |
| B | Read only changes committed on the other connection | Finish each query without an explicit `BEGIN` and close the result set. |

With only one connection, skip both groups of queries for B. Running B’s queries on A shows A’s
uncommitted changes as well, so the row counts will differ.

**Insert row 1 on A**

```sql
CREATE TRANSACTION TABLE MB90_D49 (
    id INTEGER PRIMARY KEY,
    v INTEGER
);
BEGIN;
INSERT INTO MB90_D49 VALUES (1, 10);
```

**First read on B** · Row 1 is uncommitted, so the result is 0 rows.

```sql
SELECT id, v FROM MB90_D49 ORDER BY id;
```

**Create the table on A, then insert row 2**

```sql
CREATE TABLE MB90_N49 (id INTEGER);
INSERT INTO MB90_D49 VALUES (2, 20);
```

**Second read on B** · Row 1 and the new empty table are visible. Only A can see row 2 so far.

```sql
SELECT id, v FROM MB90_D49 ORDER BY id;
SELECT COUNT(*) FROM MB90_N49;
```

**Undo row 2 on A** · Use only A from here onward.

```sql
ROLLBACK;
SELECT id, v FROM MB90_D49 ORDER BY id;
SELECT COUNT(*) FROM MB90_N49;
```

A also retains row 1 and the new empty table.

#### How the DDL failure stage affects the result {#how-the-ddl-failure-stage-affects-the-result}

Execute the next two examples **one statement at a time**. If your client stops on error, continue
from the next `ROLLBACK` on the same connection.

**Duplicate table name** · Insert row 3 and try to create the existing `MB90_N49` table again.

```sql
ALTER SESSION SET DETAILED_ERRORS = ON;
BEGIN;
INSERT INTO MB90_D49 VALUES (3, 30);
CREATE TABLE MB90_N49 (id INTEGER);
```

Expect `ERR-02024`. The statement passed syntax checking and the preceding changes have already
committed, so rows 1 and 3 remain after the next `ROLLBACK`.

```sql
ROLLBACK;
SELECT id FROM MB90_D49 ORDER BY id;
```

**Syntax error** · Add row 4, then run the CREATE statement with a trailing comma at the end of
the column list separately.

```sql
BEGIN;
INSERT INTO MB90_D49 VALUES (4, 40);
```

```sql
CREATE TABLE MB90_INVALID49 (id INTEGER, );
```

Expect `ERR-02010` here. The error occurs before the preceding changes commit. Run both statements
below to roll back row 4 and see only rows 1 and 3.

```sql
ROLLBACK;
SELECT id FROM MB90_D49 ORDER BY id;
```

#### Session settings and open savepoints {#session-settings-and-open-savepoints}

Changing only the time zone leaves row 5 uncommitted. Insert row 6 and set a savepoint. Running `TRUNCATE`
then raises `ERR-02857`. On the same connection after the error, release the savepoint and complete
the full rollback. In both cases, only rows 1 and 3 remain after the full rollback.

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

#### Test DELETE, conditional creation, and TRUNCATE {#test-delete-conditional-creation-and-truncate}

Expect 0 rows immediately after DELETE and 2 after rollback. Even when `IF NOT EXISTS` creates
no new object, row 9 commits. After TRUNCATE, rollback undoes only the last INSERT, leaving 0 rows.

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

### Reference time across DDL {#reference-time-across-ddl}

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

Both comparisons are true. Subsequent operations use the start time of the same BEGIN. The final
ROLLBACK cancels only the insert, so the table remains with 0 rows. End explicit blocks with COMMIT
or ROLLBACK.

### Write scope and recovery sequence {#write-scope-and-recovery-sequence}

Inside an explicit Standard Edition transaction, LOG inserts may be rejected with 2387 and writes
to TAG, LOOKUP or VOLATILE with 2388. Support for schema changes is independent of transaction
support for row changes.

After cancellation or disconnection, retain the error number and diagnostics without sensitive
values. Check rows by key and inspect tables, columns, indexes and privileges from another
connection. In Cluster verify on another Broker without repeating COMMIT per node. Resume at the
first unapplied step.

<a id="transaction-scope-by-table-type-ref"></a>

## Transaction scope by table type {#transaction-scope-by-table-type}

During a transaction on TRANSACTION tables, you can read LOG, TAG, LOOKUP and VOLATILE and use
them in mixed joins. Writes to these types cannot join the same transaction, and the same snapshot
and rollback guarantees do not extend to those reads. Plan consistency between ingestion and business-state
changes separately.

With an explicit `BEGIN`, the first data access fixes the `REPEATABLE READ` snapshot. TRANSACTION
tables in the same transaction share a read point. You can also see your own changes. Rolling back
to a savepoint keeps the read point. See [Locks and retries](/dbms/tables/transaction/locking-conflict-timeout/)
for an exercise with two connections.

<a id="multi-table-commits-and-failures-ref"></a>

## Multi-table commits and failures {#multi-table-commits-and-failures}

On the same connection, commit or roll back changes to multiple TRANSACTION tables as one transaction.
If the commit acknowledgment is missing, check the outcome on a new connection by business key
before retrying.

<a id="cursors-and-transaction-completion-ref"></a>

## Cursors and transaction completion {#cursors-and-transaction-completion}

Open TRANSACTION cursors can cause COMMIT/ROLLBACK to fail with Resource busy. Close SDK result
sets/statements, then retry the termination command. Disconnecting rolls back uncommitted changes,
but the client must separately establish whether the server had already committed before the
connection was lost.

Return to the connection for the first exercise. Check that no transaction is open and remove `ch8_tx`.

```sql
DROP TABLE ch8_tx;
```

Do not wait for external APIs or long computations inside BEGIN. Keep transactions short and
distinguish retrying an operation from first checking its result to make operational decisions
clearer.
