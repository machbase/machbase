---
type: docs
title: '8.10 Locks and Conflict Retries'
weight: 100
toc: true
---

<a id="transaction-locking-conflict-rdb"></a>
<a id="design-locking-conflict-rdb-busy-timeout-ddl-dml"></a>
<a id="두-연결을-준비합니다"></a>
<a id="같은-테이블의-서로-다른-행도-쓰기가-충돌합니다"></a>
<a id="wal의-오래된-읽기-스냅샷은-대기로-해결되지-않습니다"></a>
<a id="timeout은-보장된-대기-시간이-아닙니다"></a>
<a id="오류-문자열-하나로-재시도하지-마세요"></a>
<a id="실행-중인-작업을-찾아-원인을-좁힙니다"></a>

Writes to the same row or unique key can wait for the other transaction to finish. Writes to disjoint rows and keys can proceed concurrently. `QUERY_TIMEOUT` (seconds) and cancellation apply to DML waiting for locks. Object DDL locks have a separate `DDL_LOCK_TIMEOUT` (seconds).

An explicit `BEGIN` fixes a `REPEATABLE READ` snapshot on first data access. TRANSACTION tables in the transaction share that snapshot, and you can see your own changes. Rolling back to a savepoint keeps the snapshot.

## Test lock waits with two connections

Open A and B with the same account and database in a dedicated Standard exercise environment. Run setup in A.

```sql
CREATE TRANSACTION TABLE tx_lock_lab (id INTEGER PRIMARY KEY, qty INTEGER);
INSERT INTO tx_lock_lab VALUES (1, 10);
INSERT INTO tx_lock_lab VALUES (2, 20);
BEGIN;
UPDATE tx_lock_lab SET qty = 11 WHERE id = 1;
```

With A still open, run the following in B. The update to ID 2 completes. The update to ID 1 times out after about two seconds if A still holds the lock.

```sql
ALTER SESSION SET QUERY_TIMEOUT = 2;
UPDATE tx_lock_lab SET qty = 22 WHERE id = 2;
UPDATE tx_lock_lab SET qty = 12 WHERE id = 1;
```

Run `ROLLBACK` in A and retry the ID 1 update in B. The final values are 12 for ID 1 and 22 for ID 2. Restore B’s previous query timeout. Clean up after the snapshot exercise below.

## Snapshots and retries

An upsert can return `2031 (Resource busy)` when another connection has committed the key after your snapshot. The failed statement is rolled back, and previous changes and user savepoints remain. For a fresh snapshot, run a full `ROLLBACK`, then repeat the reads in a new `BEGIN`. Use `ROLLBACK` to clear a transaction aborted by a deadlock.

To check snapshot timing, issue `BEGIN` in A and read ID 1. In B, update ID 1 to 30 and commit. A still reads 12. Run `ROLLBACK` and a fresh `BEGIN` in A and read again to get 30. End the transaction and run `DROP TABLE tx_lock_lab` to clean up.

```sql
SELECT ID, USER_NAME, QUERY_TIMEOUT, DDL_LOCK_TIMEOUT FROM V$SESSION;
```
