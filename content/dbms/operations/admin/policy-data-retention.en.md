---
type: dbms
title: "Retention periods and deletion schedules"
weight: 60
toc: true
description: "Choose the time basis for deletion and check when the next job runs after initial setup, a delay, or a restart."
aliases:
  - /neo/sql/storage-size/
  - /dbms/operations-configuration-recovery/policy-data-retention/
  - /dbms-9.0/operations-configuration-recovery/policy-data-retention/
---

{{< dbms_since >}}

A retention policy periodically deletes data older than a cutoff in TAG, KV, and LOG tables. `DURATION` sets how long to keep data. `INTERVAL` sets how often to delete it. In DBMS 9.0, you can also specify the initial run time with `START AT` when you attach a policy to a table. TRANSACTION, VOLATILE, and LOOKUP tables do not support retention policies.

{{< dbms-path "Retention policy lifecycle" "Create the policy" "Attach to a table" "Check status" "Detach" "Drop the policy" >}}

For example, to keep 30 days of history for sensors A and B but stagger the deletion load, create one policy and schedule A for 02:00 and B for 03:00. Applying it to a populated table can delete existing data. Run the examples only in a dedicated test environment.

| Task | Expected result |
|---|---|
| [Create a policy](#create-retention-policy) | Check the retention period and interval in `M$RETENTION` |
| [Set the start time](#retention-start-at) | Compare the start time for each target in `V$RETENTION_JOB` |
| [Check after restart](#retention-restart) | Compare missed runs, the next scheduled run, and the actual data range |
| [Stop scheduled deletion](#detach-retention-policy) | Check that the table no longer has an attached job |

## Retention Policy {#retention-policy}

Before creating a production policy, review legal retention obligations, recovery needs, hourly input volume, and deletion load. Set `INTERVAL` long enough to exceed the deletion time measured in production, rather than choosing a fixed ratio.

`M$RETENTION` holds policy definitions. `V$RETENTION_JOB` lists the jobs for individual tables. Use the first statement to inspect policies and the second to check the schedule.
{{< dbms_since "v9.0.0" >}} The `START_TIME` and `NEXT_RUN_TIME` columns were added in 9.0.
Omit both columns on earlier versions.

```sql
SELECT * FROM M$RETENTION;
SELECT USER_NAME, TABLE_NAME, POLICY_NAME, STATE,
       LAST_DELETED_TIME, START_TIME, NEXT_RUN_TIME
  FROM V$RETENTION_JOB;
```

<a id="create-retention-policy"></a>
<a id="retention-policy-create-retention-policy"></a>

### Create a retention policy {#create-a-retention-policy}

```text
CREATE RETENTION policy_name
    DURATION duration_value {MONTH|DAY|HOUR|MIN|SEC}
    INTERVAL interval_value {DAY|HOUR|MIN|SEC};
```

`DURATION` accepts units from months down to seconds. `INTERVAL` accepts days down to seconds. One `MONTH` is exactly 30 days. For a calendar-month retention requirement, check months of different lengths to avoid keeping less history than required. See [RETENTION syntax](/dbms/sql/syntax/retention-syntax/) for syntax and eligible tables.

The following policy keeps data for 30 days and checks for rows to delete once a day.

```sql
CREATE RETENTION policy_30d DURATION 30 DAY INTERVAL 1 DAY;
SELECT * FROM M$RETENTION WHERE POLICY_NAME = 'POLICY_30D';
```

Create and drop policies as SYS. Attaching or detaching a policy requires the target table's DDL privileges. Check privileges and the change scope before using a production account.

<a id="retention-policy-retention-policy"></a>

### Attach a policy to a table {#attach-a-policy-to-a-table}

Each table can have only one retention job. The examples use different tables. Choose a schedule below and **create only the tables it needs**. Replace names already in use. Attaching a sample policy to a populated table could delete old measurements.

| Schedule to try | Practice table | How to start |
|---|---|---|
| Default schedule | `retain_demo` | Omit `START AT` in the example below |
| Daily at 02:00 | `retain_demo_a` | Set the [first run time](#retention-start-at) |
| From a future date | `retain_demo_date` | Set the [date and time](#start-on-a-future-date) |
| Stagger jobs across two times | `retain_demo_a`, `retain_demo_b` | Set A to 02:00, then [set B to 03:00](#set-different-start-times-for-tables-with-the-same-policy) |

To try only the default schedule, create one empty TAG table. Attach the policy after creation succeeds.

```sql
CREATE TAG TABLE retain_demo (
    name VARCHAR(20) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE SUMMARIZED
);
```

```sql
ALTER TABLE retain_demo ADD RETENTION policy_30d;

SELECT USER_NAME, TABLE_NAME, POLICY_NAME, STATE
  FROM V$RETENTION_JOB
 WHERE TABLE_NAME = 'RETAIN_DEMO';
```

Only one policy can apply to a table. TAG uses `BASETIME` and LOG uses `_ARRIVAL_TIME` to identify old data. Deletion follows the configured schedule and may start later than attachment. Omitting `START AT` retains the original initial wait, repetition, and retry behavior. The examples with specific start times are alternatives to the default schedule.

<a id="retention-start-at"></a>

### Set the first run time {#set-the-first-run-time}

{{< dbms_since "v9.0.0" >}}

| Setting | Role | Where it is specified |
|---|---|---|
| DURATION | How long to retain data | CREATE RETENTION |
| INTERVAL | Interval between deletion jobs | CREATE RETENTION |
| START AT | The first-run reference for that table's job | ALTER TABLE ... ADD RETENTION |

The start reference is not a property of the shared policy but **a property of the per-table retention job**. It is used in both the Standard and Cluster Editions, and the existing table type and privilege scope are unchanged. A job with START AT performs no deletion before its first scheduled time. A table can be attached to only one policy, so if one is already attached, detach it first and then pick an example. Subsequent deletion jobs remove data according to the configured retention period, so verify this on a dedicated exercise table.

#### Schedule the first run at night {#schedule-the-first-run-at-night}

The example below creates table A separately from the default schedule example. Reuse `policy_30d`, the [policy created earlier](#create-retention-policy). If it is already attached to A, skip this step.

```sql
CREATE TAG TABLE retain_demo_a (
    name VARCHAR(20) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE SUMMARIZED
);
```

```sql
ALTER TABLE retain_demo_a ADD RETENTION policy_30d START AT '02:00';
```

Use exactly five characters in 24-hour `HH:MI` format in the server time zone. The date is determined when the command runs.

| Command execution time | START AT | First-run reference |
|---|---|---|
| Today at 01:00 | '02:00' | Today at 02:00 |
| Today at 03:00 | '02:00' | Tomorrow at 02:00 |
| Today at 02:00 | '02:00' | Tomorrow at 02:00 |

If the specified time is at or before the current time, the first run moves to the next day. With an INTERVAL of 1 DAY, the example repeats every 24 hours from that first run. Its local time can therefore shift when daylight saving time (DST) changes.

#### Start on a future date {#start-on-a-future-date}

Use a separate table for the future-date example. Substitute the date you want in the future.

```sql
CREATE TAG TABLE retain_demo_date (
    name VARCHAR(20) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE SUMMARIZED
);
```

```sql
ALTER TABLE retain_demo_date ADD RETENTION policy_30d
    START AT TO_DATE('2099-01-02 02:00:00', 'YYYY-MM-DD HH24:MI:SS');
```

TO_DATE requires string constants for both the date and the format. A date and time at or before the present produces an error. START AT does not accept NULL, bind variables, NOW, general expressions or subqueries. If you omit the format, `TO_DATE('2099-01-02 02:00:00')` uses the session's DEFAULT_DATE_FORMAT. Specify a format to avoid ambiguity.

#### Set different start times for tables with the same policy {#set-different-start-times-for-tables-with-the-same-policy}

The [nightly start time](#schedule-the-first-run-at-night) example scheduled A for 02:00. Create just table B next and set its first run to 03:00 using the same policy.

```sql
CREATE TAG TABLE retain_demo_b (
    name VARCHAR(20) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE SUMMARIZED
);
```

```sql
ALTER TABLE retain_demo_b ADD RETENTION policy_30d START AT '03:00';

SELECT USER_NAME, TABLE_NAME, POLICY_NAME, START_TIME, NEXT_RUN_TIME
  FROM V$RETENTION_JOB
 WHERE TABLE_NAME IN ('RETAIN_DEMO_A', 'RETAIN_DEMO_B')
 ORDER BY TABLE_NAME;
```

Both rows show `POLICY_30D` in `POLICY_NAME`. The retention period and interval are the same. Only the initial times differ, 02:00 for A and 03:00 for B.

- On `ERR-02025`, check that you created table A or B under the intended database and owner.
- `ERR-02704` means the table already has a retention job. Instead of retrying `ADD RETENTION`, see how to [change the existing start time](#retention-change-start).

#### Time zones and prepared statements {#time-zones-and-prepared-statements}

Machbase interprets START AT in the **server time zone**. The time zones of the client and session do not affect this rule. An ordinary TO_DATE in SELECT can interpret time zones differently. Omitting the format selects the session's date format. The server time zone still determines the start time. Once registered, the start time is stored as an absolute instant. Changing the server time zone does not recalculate it to keep the same local time.

PREPARE checks syntax, constant types and the number of arguments. EXECUTE checks the value format and range, decides between today and tomorrow and checks whether the time is in the future. A date in the future at PREPARE can cause an error if it has passed by EXECUTE. Each new execution determines its own start time.

<a id="retention-schedule"></a>

### Execution interval and deletion cutoff {#execution-interval-and-deletion-cutoff}

Writing the first-run reference as T0 and the INTERVAL as I, the schedule is as follows.

```text
T0 → T0+I → T0+2I → T0+3I → ...
```

Even if a job runs late, completion does not reset its schedule. The next run is the first original slot after completion. For an hourly schedule starting at 00:00, if the 01:00 run ends at 02:10, the next run is at 03:00. The missed 02:00 slot is skipped.

**The cutoff is the actual start time minus the retention period**. With 30 days of retention, if a 02:00 job starts at 02:10, its cutoff is 30 days before 02:10. `START AT` does not change the time basis, `BASETIME` for TAG or `_ARRIVAL_TIME` for LOG. Distinguish scheduled time, actual start, completion, and cutoff.

On failure, the job waits before retrying. Its scheduled time does not advance until it succeeds. Moving the system clock backward does not reschedule completed runs. Out-of-range duration conversions or schedule calculations return errors without wrapping. Load or retries can delay the actual start.

<a id="retention-restart"></a>

### Restarts and delayed runs {#restarts-and-delayed-runs}

The start reference and the next scheduled time are persisted, so the original period is kept across a restart.

| State at restart | Handling |
|---|---|
| The next run is scheduled for a future time. | Wait until that time |
| The next scheduled time has passed | Run once, then resume at the next future slot in the original schedule |
| Multiple missed runs | Missed runs are not replayed in succession |

For an hourly schedule starting at 00:00 with the 01:00 run still pending, restarting at 01:20 triggers one run. If it finishes at 01:21, the next run is at 02:00.

If a failure occurs after DELETE succeeds but before the next run time is saved, the same deletion can run again. If the new time has already been committed, a later cleanup error does not undo it. Exactly-once execution is not guaranteed. Cluster propagates a common initial start, but each Broker tracks its next run after completion. See [Cluster operations](/dbms/operations/admin/cluster/#retention-schedule-cluster) for failover and status checks.

<a id="retention-change-start"></a>

### Changing the start time {#changing-the-start-time}

Run this only if **`retain_demo` uses the default schedule**. If you tried a different schedule, substitute the table you created in each command. To change only the start time, detach the current policy and reattach it with the new time. Record the old policy and schedule and verify that the new policy exists before detaching.

```sql
ALTER TABLE retain_demo DROP RETENTION;
```

Reattach only after detachment succeeds.

```sql
ALTER TABLE retain_demo ADD RETENTION policy_30d START AT '03:00';
```

The two commands are separate. The table has no retention job between them. Reattaching creates a schedule with a new initial time. Detaching does not recover deleted data.

<a id="detach-retention-policy"></a>
<a id="retention-policy-detach-retention-policy"></a>

### Detach a policy from a table {#detach-a-policy-from-a-table}

In `V$RETENTION_JOB`, check which practice tables actually have jobs. Run **only the statements for tables you attached**. If you tried all four, detach every policy assignment before dropping the policy in the next step.

```sql
-- Default schedule
ALTER TABLE retain_demo DROP RETENTION;
```

```sql
-- Nightly at 02:00
ALTER TABLE retain_demo_a DROP RETENTION;
```

```sql
-- Specific future date
ALTER TABLE retain_demo_date DROP RETENTION;
```

```sql
-- Second table in the staggered schedule
ALTER TABLE retain_demo_b DROP RETENTION;
```

Detaching stops scheduled deletion. It cannot restore deleted data. Check that the target table disappears from `V$RETENTION_JOB`.

<a id="delete-retention-policy"></a>
<a id="retention-policy-delete-retention-policy"></a>

### Drop a retention policy {#drop-a-retention-policy}

First detach the policy from every table that uses it, then drop the policy object.

```sql
SELECT USER_NAME, TABLE_NAME
  FROM V$RETENTION_JOB
 WHERE POLICY_NAME = 'POLICY_30D';
```

Use SYS to drop it only if the query returns no rows and **you created this policy for the exercise**. Stop if other users still have jobs attached.

```sql
DROP RETENTION policy_30d;
```

`ALTER TABLE ... DROP RETENTION` detaches the policy from the table. `DROP RETENTION` deletes the policy object. A policy still in use cannot be dropped. Clean up only the empty tables that you created for this exercise.

<a id="applicable-privileges-retention-sys"></a>
<a id="retention-policy-applicable-privileges-retention-sys"></a>

### Scope and privileges {#scope-and-privileges}

| Table type | Supported |
|---|---|
| TAG, KV, LOG | Yes |
| TRANSACTION, VOLATILE, LOOKUP | No |

If the policy administrator and table owner are different accounts, validate the actual privilege configuration before production use. For another owner's table, explicitly grant only the required privileges.

<a id="execution-status-check-state-retention"></a>
<a id="retention-policy-execution-status-check-state-retention"></a>

### Check job status {#check-job-status}

The query below is for 9.0. On 8.5 and 8.7, omit `START_TIME` and `NEXT_RUN_TIME`.

```sql
SELECT USER_NAME, TABLE_NAME, POLICY_NAME, STATE,
       LAST_DELETED_TIME, START_TIME, NEXT_RUN_TIME
  FROM V$RETENTION_JOB
 ORDER BY USER_NAME, TABLE_NAME;
```

Read `STATE` to check whether the job is running (`RUNNING`), waiting (`WAITING`), or stopped (`STOPPED`). `LAST_DELETED_TIME` is the cutoff used by the last deletion. Check the job log for the actual completion time. Also check the oldest timestamp in the table and the row count trend.


| State column | Meaning |
|---|---|
| START_TIME | Initial execution reference |
| NEXT_RUN_TIME | Scheduled time of the pending run |
| LAST_DELETED_TIME | Cutoff used by the last successful DELETE |

Jobs without START AT have NULL for both START_TIME and NEXT_RUN_TIME. NEXT_RUN_TIME may be in the past during a run, delay, or retry. At registration, START_TIME and NEXT_RUN_TIME match. Check the target data to confirm deletion. See the [catalog column definitions](/dbms/reference/system-catalog/virtual-table-full/#vretention_job).

### Upgrades and backups {#upgrades-and-backups}

Upgrade the metadata to store the initial schedule and the next run time. Existing jobs retain their schedules without a start time. An older engine that lacks support for the upgraded metadata cannot open the database. Physical backup and restore preserve the schedule, and the restart rules also apply after restoration. The retention worker does not run on a database attached with MOUNT. The existing restrictions on logical RESTORE of images containing retention policies still apply.

- [The retention schedule during backup and restore](/dbms/operations/admin/backup-restore-mount/#retention-backup-schedule)
- [Meta upgrade compatibility](/dbms/reference/support-scope-constraints/compatibility-version/#retention-start-at-compatibility)
