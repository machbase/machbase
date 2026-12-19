---
type: dbms
title: TRANSACTION lock waits and retries
weight: 100
toc: true
description: Use two connections to investigate row conflicts and read snapshots. Compare QUERY_TIMEOUT and DDL_LOCK_TIMEOUT with 8.7 behavior.
nextstep: tables/transaction/operations-lifecycle
aliases:
  - /dbms/rdb-table-usage/locking-conflict-timeout/
  - /dbms-9.0/rdb-table-usage/locking-conflict-timeout/
---

{{< dbms_since "v9.0.0" >}}

<a id="transaction-locking-conflict-rdb"></a>
<a id="design-locking-conflict-rdb-busy-timeout-ddl-dml"></a>
<a id="check-locks-with-two-connections-ref"></a>
<a id="check-locks-with-two-connections-ref-2"></a>
<a id="check-locks-with-two-connections-ref-3"></a>
<a id="check-locks-with-two-connections-ref-4"></a>
<a id="check-locks-with-two-connections-ref-5"></a>
<a id="check-locks-with-two-connections-ref-6"></a>

Two operators update inventory simultaneously. After A modifies part 1, leave the change uncommitted.
Have B try **part 2** and then **the same part 1** to see when it must wait.

| Situation | Response |
|---|---|
| Another connection is modifying the same row or unique key | Check wait conditions and timeouts in the [two-connection exercise](#lock-two-users) |
| A value committed on another connection remains invisible | Check whether you need a new [read snapshot](#lock-snapshot) |
| Error while waiting for DDL | Check [whether earlier changes committed](/dbms/tables/transaction/transaction/#ddl-outcome) first |
| Different rows also conflicted in 8.7 | See the [earlier version exercise and changes](#lock-87) |

Writes to the same row or unique key can wait for the other transaction to finish. Writes to disjoint
rows and keys can proceed concurrently. `QUERY_TIMEOUT` (seconds) and cancellation apply to DML
waiting for locks. Object DDL locks have a separate `DDL_LOCK_TIMEOUT` (seconds).

An explicit `BEGIN` fixes a `REPEATABLE READ` snapshot on first data access. TRANSACTION tables
in the transaction share that snapshot, and you can see your own changes. Rolling back to a savepoint
keeps the snapshot.

<a id="lock-two-users"></a>

## Check locks with two connections {#check-locks-with-two-connections}

Open A and B with the same account and database in a dedicated Standard exercise environment. Run setup in A.

```sql
CREATE TRANSACTION TABLE tx_lock_lab (id INTEGER PRIMARY KEY, qty INTEGER);
INSERT INTO tx_lock_lab VALUES (1, 10);
INSERT INTO tx_lock_lab VALUES (2, 20);
BEGIN;
UPDATE tx_lock_lab SET qty = 11 WHERE id = 1;
```

Leave A open and execute in B. Updating ID 2 completes. Updating ID 1 times out after about 2 seconds
unless A releases the lock.

```sql
ALTER SESSION SET QUERY_TIMEOUT = 2;
UPDATE tx_lock_lab SET qty = 22 WHERE id = 2;
UPDATE tx_lock_lab SET qty = 12 WHERE id = 1;
```

Run `ROLLBACK` in A and retry the ID 1 update in B. The final values are 12 for ID 1 and 22 for
ID 2. Restore B’s previous query timeout. Clean up after the snapshot exercise below.

| Order | Connection A | Connection B | Expected observation |
|---|---|---|---|
| 1 | Set quantity for ID 1 to 11, leave uncommitted | Wait | A is modifying row 1 |
| 2 | Keep open | Set quantity for ID 2 to 22 | Completes without conflict |
| 3 | Keep open | Set quantity for ID 1 to 12 | Times out unless A finishes first |
| 4 | Rollback | Retry setting quantity for ID 1 to 12 | ID 1 has 12 and ID 2 has 22 |

<a id="lock-snapshot"></a>

## Snapshots and retries {#snapshots-and-retries}

An upsert can return `2031 (Resource busy)` when another connection has committed the key after
your snapshot. The failed statement is rolled back, and previous changes and user savepoints remain.
For a fresh snapshot, run a full `ROLLBACK`, then repeat the reads in a new `BEGIN`. Use `ROLLBACK`
to clear a transaction aborted by a deadlock.

Use the same connections in this order to check **which version a read sees**.

1. In A, run `BEGIN` and select ID 1. The first read shows a quantity of 12.
2. In B, update ID 1 to 30 and commit.
3. When A reads ID 1 again within the same transaction, it still sees 12, as on its first read.
4. In A, run `ROLLBACK`, start a new `BEGIN` and query again. The result is 30.

End the transactions on both connections and run `DROP TABLE tx_lock_lab`. The following query
shows the timeout per connection. It cannot identify which user holds a lock on a particular row.

```sql
SELECT ID, USER_NAME, QUERY_TIMEOUT, DDL_LOCK_TIMEOUT FROM V$SESSION;
```

<a id="lock-87"></a>

## Locking behavior in 8.7 {#locking-behavior-in-8-7}

{{< dbms_since "v8.7.0" >}}

{{< dbms_version_status "unsupported" "v9.0.0" >}} The examples below apply to the 8.7 storage engine. Version 9.0 does not support the TRANSACTION journal settings, `ALTER SESSION SET TRANSACTION_BUSY_TIMEOUT_MS` or the corresponding V$SESSION column. For 9.0, use the two-connection exercise above.
See also [Version changes](/dbms/reference/support-scope-constraints/compatibility-version/#upgrade90).

In the 8.7 storage engine, Resource busy can occur even when two transactions update different
rows in the same TRANSACTION table. Consider conflicts beyond row locks. Some clear when the other
writer finishes, while others require a new transaction.

### Practice environment {#practice-environment}

This 8.7 exercise assumes the default WAL settings in a Standard Edition test environment. Open
two connections, A and B, to the same account and database. Follow the given order and read each
SELECT result to the end before closing its cursor. Leave production journal settings unchanged.

Prepare the table in A.

```sql
SELECT NAME, VALUE FROM V$PROPERTY WHERE NAME = 'TRANSACTION_JOURNAL_MODE';

CREATE TRANSACTION TABLE ch8_lock (id INTEGER PRIMARY KEY, val INTEGER);
INSERT INTO ch8_lock VALUES (1, 10);
INSERT INTO ch8_lock VALUES (2, 20);
```

TRANSACTION_JOURNAL_MODE=4 means WAL. With another value, check the environment before expecting the
WAL snapshot results below.

### Concurrent write conflicts {#concurrent-write-conflicts}

In A, begin a transaction and leave it open.

```sql
BEGIN;
UPDATE ch8_lock SET val = 11 WHERE id = 1;
```

Next query in B. Set the wait time to 0 only on the example B connection.

```sql
ALTER SESSION SET TRANSACTION_BUSY_TIMEOUT_MS = 0;
SELECT id, val FROM ch8_lock ORDER BY id;
```

B sees the previous values 10 and 20. A’s value of 11 remains uncommitted. The next UPDATE on B
deliberately produces Resource busy.

```sql
-- B is expected to fail because it writes the same table as A, even on a different row.
UPDATE ch8_lock SET val = val + 1 WHERE id = 2;
```

COMMIT in A, then repeat the UPDATE in B.

```sql
-- A
COMMIT;
```

```sql
-- B
UPDATE ch8_lock SET val = val + 1 WHERE id = 2;
SELECT id, val FROM ch8_lock ORDER BY id;
```

Values are now 11 and 21. This demonstrates why same-table write conflicts must not be interpreted
as conventional row-level locking.

### WAL snapshot conflicts {#wal-snapshot-conflicts}

After completing the preceding steps, open a read transaction in A.

```sql
-- A
BEGIN;
SELECT val FROM ch8_lock WHERE id = 1;
```

After A reads 11, change the value in B. B has no explicit transaction active.

```sql
-- B
UPDATE ch8_lock SET val = val + 10 WHERE id = 1;
```

Switching A to a write now is expected to cause a snapshot conflict.

```sql
-- Intentionally failing step on A
UPDATE ch8_lock SET val = val + 1 WHERE id = 1;
```

Another connection has already committed, so A cannot turn its old read snapshot into a write.
In 8.7, even a longer busy timeout or a setting of -1 cannot resolve this conflict. End A’s transaction
and reconsider the new state before trying the UPDATE again.

```sql
-- A
ROLLBACK;
BEGIN;
UPDATE ch8_lock SET val = val + 1 WHERE id = 1;
COMMIT;
SELECT id, val FROM ch8_lock ORDER BY id;
```

Final values are 22 and 21. If the next change was calculated from a value read earlier, repeat the
read and business decision in the new transaction.

### busy timeout {#busy-timeout}

In the 8.7 series, new sessions inherit the server’s TRANSACTION_BUSY_TIMEOUT_MS. The default was
30,000 ms in 8.7.0–8.7.2 and changed to 0 ms in 8.7.3. In those releases, ALTER SESSION changes
the setting for the current session. This setting is unavailable in 9.0. See [Test with two connections in 9.0](#lock-two-users).

| Value | Handling of temporary lock conflicts |
|---|---|
| -1 | Wait until cancellation, disconnection, or lock release |
| 0 | Return busy without waiting |
| Positive | Wait up to that many milliseconds, then proceed or return busy |

Conflicts that retries cannot resolve, such as a stale snapshot when switching to writes, are exceptions
to this policy. A value of -1 cannot retry every conflict indefinitely. DDL_LOCK_TIMEOUT separately
controls DDL lock waits. Changing it does not resolve a snapshot conflict.

### Errors and retries {#errors-and-retries}

Retrying because the message contains TRANSACTION also repeats type, constraint, and permission
errors. Use driver error codes, complete diagnostics, and operation type to identify retryable lock
conflicts.

To retry an explicit transaction, close open result sets, ROLLBACK, and rerun in a new transaction
within bounded attempts and total request time. Connection loss and lost COMMIT responses are
separate cases. Repeating counter increments or order processing without checking business keys for
prior completion can apply changes twice.

### Conflict diagnosis {#conflict-diagnosis}

```sql
SELECT id, user_name, user_ip, transaction_busy_timeout_ms
  FROM V$SESSION WHERE closed = 0 ORDER BY id;

SELECT id, sess_id, state, query FROM V$STMT
 WHERE state LIKE 'Execute in progress%'
    OR state LIKE 'Fetch in progress%';
```

This query cannot identify the lock owner directly. V$MUTEX provides statistics on internal server
mutexes and does not list locks on business rows. Compare connection data with application records
of BEGIN and transaction completion. Forcing a session to close can cancel uncommitted work, so
investigate first.

Confirm that neither connection has an open transaction, then clean up in A.

```sql
DROP TABLE ch8_lock;
```

Closing example connections A and B removes the effect of B's session timeout. In production, moving
external API calls and long computations outside BEGIN can itself reduce waits.

## DDL and prior commits {#ddl-and-prior-commits}

{{< dbms_version_status "changed" "v9.0.0" >}}

A DDL lock timeout can follow a successful DML commit. Check the key on a separate connection before
repeating an INSERT.

[Check the committed rows](/dbms/tables/transaction/transaction/#ddl90)
