---
type: dbms
title: LOG deletion boundaries and retention policies
weight: 70
toc: true
description: Compare which rows OLDEST, EXCEPT, and BEFORE delete or retain, then apply a recurring retention policy.
nextstep: tables/log/constraints-errors-troubleshooting
aliases:
  - /dbms/log-table-usage/operations-lifecycle/
  - /dbms-9.0/log-table-usage/operations-lifecycle/
---

{{< dbms_since >}}

Suppose you want to delete all logs collected through midnight at the start of January 2. For LOG, `BEFORE` **also deletes rows exactly at the specified time**.
First count the rows whose arrival time `_arrival_time` is at or before the boundary.

{{< callout type="warning" >}}
A log with yesterday’s `event_time` can count as today’s record if it arrived today. Before deleting
anything, check [how the two times differ](/dbms/tables/log/arrival-time-model/) and [whether you can read the backup](#lifecycle-log-backup).
{{< /callout >}}

[Compare deletion methods on the same three rows](#delete-log-examples) · [Periodic deletion](#retention-log-policy)
· [Disk usage after deletion](#lifecycle-log-monitoring)

<a id="original-85-deleting-data"></a>
<a id="delete-log-syntax"></a>

<a id="choose-a-deletion-method-ref"></a>

## Choose a deletion method {#choose-a-deletion-method}

| Purpose | Command | Basis |
|---|---|---|
| Delete the oldest N rows | OLDEST n ROWS | Oldest ingested rows first |
| Keep only the latest N rows | EXCEPT n ROWS | Number of rows to retain |
| Keep only a recent period | For example, EXCEPT n DAY | Current server time minus the period |
| Delete through a fixed timestamp | BEFORE datetime_expr | Includes the specified _arrival_time boundary |
| Delete all data | DELETE without a predicate, or TRUNCATE | All rows |
| Manage retention periodically | Retention Policy | Retention period and execution interval |

TRANSACTION `ROLLBACK` cannot recover deleted LOG rows. In production, verify the backup and the
actual range before deleting.

<a id="delete-log-examples"></a>

<a id="compare-deletion-methods-ref"></a>

## Compare deletion methods {#compare-deletion-methods}

Running deletion statements in sequence lets earlier deletions affect later results. To compare
them here, copy the same three rows to separate tables.

```sql
CREATE LOG TABLE ch7_lifecycle (event_id INTEGER);
CREATE LOG TABLE ch7_oldest (event_id INTEGER);
CREATE LOG TABLE ch7_keep (event_id INTEGER);
CREATE LOG TABLE ch7_before (event_id INTEGER);

INSERT INTO ch7_lifecycle(_arrival_time, event_id)
VALUES (TO_DATE('2026-01-01', 'YYYY-MM-DD'), 1);
INSERT INTO ch7_lifecycle(_arrival_time, event_id)
VALUES (TO_DATE('2026-01-02', 'YYYY-MM-DD'), 2);
INSERT INTO ch7_lifecycle(_arrival_time, event_id)
VALUES (TO_DATE('2026-01-03', 'YYYY-MM-DD'), 3);

INSERT INTO ch7_oldest(_arrival_time, event_id)
SELECT _arrival_time, event_id FROM ch7_lifecycle ORDER BY _arrival_time;
INSERT INTO ch7_keep(_arrival_time, event_id)
SELECT _arrival_time, event_id FROM ch7_lifecycle ORDER BY _arrival_time;
INSERT INTO ch7_before(_arrival_time, event_id)
SELECT _arrival_time, event_id FROM ch7_lifecycle ORDER BY _arrival_time;

SELECT COUNT(*) AS delete_candidates FROM ch7_before
 WHERE _arrival_time <= TO_DATE('2026-01-02', 'YYYY-MM-DD');

DELETE FROM ch7_oldest OLDEST 1 ROWS;
DELETE FROM ch7_keep EXCEPT 1 ROWS;
DELETE FROM ch7_before BEFORE TO_DATE('2026-01-02', 'YYYY-MM-DD');

SELECT event_id FROM ch7_oldest ORDER BY event_id;
SELECT event_id FROM ch7_keep ORDER BY event_id;
SELECT event_id FROM ch7_before ORDER BY event_id;
```

The pre-deletion count is 2. The following events remain in each table.

| Table | Remaining event_id values |
|---|---|
| ch7_oldest | 2, 3 |
| ch7_keep | 3 |
| ch7_before | 3 |

The name BEFORE can be misleading. LOG deletion includes rows at the specified time. A preview
count using `WHERE _arrival_time < boundary` may miss rows that will be deleted, so check with `<=` as above.

```sql
DELETE FROM ch7_lifecycle;
SELECT COUNT(*) AS remaining_rows FROM ch7_lifecycle;

DROP TABLE ch7_before;
DROP TABLE ch7_keep;
DROP TABLE ch7_oldest;
DROP TABLE ch7_lifecycle;
```

After DELETE without a predicate, the count is 0 and the table definition remains.

<a id="deletion-by-relative-period-ref"></a>

## Deletion by relative period {#deletion-by-relative-period}

```sql
CREATE LOG TABLE ch7_period (event_id INTEGER);
INSERT INTO ch7_period(_arrival_time, event_id) VALUES (SYSDATE - 2d, 1);
INSERT INTO ch7_period(_arrival_time, event_id) VALUES (SYSDATE, 2);

DELETE FROM ch7_period EXCEPT 1 DAY;
SELECT event_id FROM ch7_period ORDER BY event_id;

DROP TABLE ch7_period;
```

If you run every step from creation through the query without delay, only row 2 remains. The cutoff
uses current server time, which continues to advance when ingestion stops. Base your retention
policy on that behavior, independently of the last inserted row’s timestamp.

<a id="retention-log-policy"></a>

<a id="retention-policy-ref"></a>

## Retention Policy {#retention-policy}

The next example tests a 1-day retention period and a 1-minute interval. These short values are
for the exercise only. Use an account with privileges to create a policy and attach it to a table.

```sql
CREATE LOG TABLE ch7_retention (event_id INTEGER);
INSERT INTO ch7_retention(_arrival_time, event_id) VALUES (SYSDATE - 2d, 1);
INSERT INTO ch7_retention(_arrival_time, event_id) VALUES (SYSDATE, 2);

CREATE RETENTION ch7_policy DURATION 1 DAY INTERVAL 1 MIN;
ALTER TABLE ch7_retention ADD RETENTION ch7_policy;

SELECT * FROM M$RETENTION WHERE POLICY_NAME = 'CH7_POLICY';
SELECT TABLE_NAME, POLICY_NAME, STATE, LAST_DELETED_TIME
  FROM V$RETENTION_JOB WHERE TABLE_NAME = 'CH7_RETENTION';
SELECT event_id FROM ch7_retention ORDER BY event_id;
```

`DURATION` is the period to retain and `INTERVAL` is how often deletion runs. If you run the next
two queries immediately after attaching the policy, both rows may still be visible. **Wait one full minute plus processing time**,
then rerun only the queries below.

| When to check | What to look for |
|---|---|
| Immediately after attachment | `M$RETENTION` shows 86,400 seconds of retention and a 60-second interval. If `V$RETENTION_JOB` is `WAITING` and `LAST_DELETED_TIME` is NULL, both rows 1 and 2 may still appear. |
| After the first deletion finishes | Verify that row 1 from two days ago is gone and only row 2 remains |
| After detaching the policy | Check that the job query returns 0 rows |

`WAITING` alone does not establish completion. `LAST_DELETED_TIME` is the deletion cutoff time.
Check the remaining rows in the table as well to verify the actual range deleted.

```sql
SELECT TABLE_NAME, STATE, LAST_DELETED_TIME
  FROM V$RETENTION_JOB WHERE TABLE_NAME = 'CH7_RETENTION';
SELECT event_id FROM ch7_retention ORDER BY event_id;
```

After the exercise, detach the policy before dropping the policy and table.

```sql
ALTER TABLE ch7_retention DROP RETENTION;
SELECT TABLE_NAME FROM V$RETENTION_JOB WHERE TABLE_NAME = 'CH7_RETENTION';
DROP RETENTION ch7_policy;
DROP TABLE ch7_retention;
```

After detaching the policy, the job query returns 0 rows. Previously deleted rows stay deleted.
Each table can have one policy. Detach an active policy before dropping it. See [Data retention policies](/dbms/operations/admin/policy-data-retention/)
for the full operating guidance.

<a id="lifecycle-log-backup"></a>

<a id="verify-backups-before-deletion-ref"></a>

## Verify backups before deletion {#verify-backups-before-deletion}

To check recoverability, query the period you plan to delete in a mounted backup or an isolated
restore environment. Set retention periods separately for source data, backups and stored aggregates.
For the commands in each environment, see [Backup, restore and mount](/dbms/operations/admin/backup-restore-mount/).

<a id="lifecycle-log-monitoring"></a>

<a id="data-and-disk-space-ref"></a>

## Data and disk space {#data-and-disk-space}

Rows may disappear from queries before the operating system reclaims file space. Check ingestion
volume, the oldest remaining timestamp, index/storage cleanup state, and disk usage together. Do not
delete a wider period simply because disk usage does not decrease immediately.

If deletion results differ from expectations, first check the cutoff timestamp and assigned policy.
For data subject to retention obligations, stop further deletion and agree on the scope with the
responsible owner.

### Schedule the first deletion for nighttime {#schedule-the-first-deletion-for-nighttime}

{{< dbms_since "v9.0.0" >}}

The exercise above is the existing method, with START AT omitted. To start the first deletion job at
a time of your choosing, such as during the night, specify START AT when attaching the policy. To
change the time of an already attached job, you must detach it first.
See [setting the time, restarts, and status queries](/dbms/operations/admin/policy-data-retention/#retention-start-at).
START AT does not change the LOG table's _ARRIVAL_TIME deletion basis or the DURATION.
