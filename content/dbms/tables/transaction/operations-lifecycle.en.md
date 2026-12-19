---
type: dbms
title: Clean up TRANSACTION orders and resume batches
weight: 70
toc: true
description: Select by both date and status, roll back a deletion, and check backups and the point from which to resume.
nextstep: tables/transaction/backup-restore-mount
aliases:
  - /dbms/rdb-table-usage/operations-lifecycle/
  - /dbms-9.0/rdb-table-usage/operations-lifecycle/
---

{{< dbms_since "v8.7.0" >}}

Remove only canceled orders created before January 1. First decide which of the three rows should
disappear. Check the result in the [rollback exercise](#operations-rdb-cleanup).

| Order ID | Created | State | Action |
|---|---|---|---|
| 1 | December 1, 2025 | Cancellation | Candidate for deletion |
| 2 | December 1, 2025 | Pending | Keep because work remains |
| 3 | February 1, 2026 | Cancellation | Keep because the date is outside the range |

Expect 2 rows immediately after deletion and all 3 original rows after rollback. In production, [verify the backup](#operations-rdb-backup-recovery)
and decide where to resume before starting.

<a id="operations-rdb-lifecycle"></a>

<a id="data-retention-criteria-ref"></a>

## Data retention criteria {#data-retention-criteria}

Use TAG/LOG for source time series and TRANSACTION for mutable state or summary results. Their
retention periods need not match. TAG/LOG Retention Policy does not directly apply to TRANSACTION.
Design DELETE predicates and external scheduling for business requirements.

<a id="operations-rdb-transaction"></a>
<a id="operations-rdb-cleanup"></a>

<a id="deletion-and-rollback-ref"></a>

## Deletion and rollback {#deletion-and-rollback}

```sql
CREATE TRANSACTION TABLE ch8_cleanup (
    id      LONG PRIMARY KEY,
    status  VARCHAR(16),
    created DATETIME
);
INSERT INTO ch8_cleanup VALUES (1, 'CANCELLED', TO_DATE('2025-12-01', 'YYYY-MM-DD'));
INSERT INTO ch8_cleanup VALUES (2, 'PENDING', TO_DATE('2025-12-01', 'YYYY-MM-DD'));
INSERT INTO ch8_cleanup VALUES (3, 'CANCELLED', TO_DATE('2026-02-01', 'YYYY-MM-DD'));

BEGIN;
SELECT COUNT(*) AS delete_candidates FROM ch8_cleanup
 WHERE status = 'CANCELLED' AND created < TO_DATE('2026-01-01', 'YYYY-MM-DD');
DELETE FROM ch8_cleanup
 WHERE status = 'CANCELLED' AND created < TO_DATE('2026-01-01', 'YYYY-MM-DD');
SELECT id, status FROM ch8_cleanup ORDER BY id;
ROLLBACK;

SELECT COUNT(*) AS after_rollback FROM ch8_cleanup;
```

One row matches. During deletion, IDs 2 and 3 remain. Rolling back restores the original 3 rows.
This exercise rolls back for verification. In production, use COMMIT when the change is approved
and the result has been checked. Close result cursors before ending the transaction.

Do not equate preliminary query counts with actual affected rows. Account for concurrent changes and
snapshot conflicts, and record affected counts returned during execution and final state. See
[Locks and Retries](/dbms/tables/transaction/locking-conflict-timeout/).

<a id="process-batches-and-resume-after-interruptions-ref"></a>

## Process batches and resume after interruptions {#process-batches-and-resume-after-interruptions}

Split deletions into date or unique key ranges to keep transactions short. Record each range’s
boundaries, row count and commit outcome so that you can resume at the right point after an interruption.

When moving reference data, verify the copy before deleting the source rows. If a failure interrupts
a commit across multiple TRANSACTION tables, do not assume all the changes committed atomically.
Verify the outcome in each table before resuming. Plan for verification and restart using the [transaction guarantees](/dbms/tables/transaction/transaction/).
Avoid waiting for slow external API or file operations inside BEGIN.

<a id="operations-rdb-backup-recovery"></a>

<a id="backup-validation-ref"></a>

## Backup validation {#backup-validation}

After a successful backup command, also check business keys, row counts, totals and indexes in
the mounted backup. Use the three-part name `mount_alias.owner.table_name` for a mount. A two-part
name can lead to confusing live data with the backup.

Even incremental backups include a complete TRANSACTION table storage snapshot at the backup point.
Do not estimate additional space only from the changed row count. For exercises, see
[Backup, Restore, and Mount](/dbms/tables/transaction/backup-restore-mount/).

<a id="operations-rdb-checklist"></a>

<a id="checks-after-cleanup-ref"></a>

## Checks after cleanup {#checks-after-cleanup}

Use the documented cleanup and backup procedures to reclaim space.

```sql
DROP TABLE ch8_cleanup;
```

If cleanup fails, check the last successful range and commit result before attempting further
deletion. These records reduce omissions and duplicate processing.
