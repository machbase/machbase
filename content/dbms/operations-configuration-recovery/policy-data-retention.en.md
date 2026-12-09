---
type: docs
title: '16.5 Data Retention Policies'
weight: 150
toc: true
aliases:
  - /dbms-8.9/operations-configuration-recovery/policy-data-retention/
---

{{< dbms_since >}}

A retention policy periodically deletes data older than a cutoff time from TAG, KV, and LOG
tables. `DURATION` specifies the retention period; `INTERVAL` specifies the deletion job frequency.
Retention policies cannot be applied to TRANSACTION, VOLATILE, or LOOKUP tables.

```text
Create policy → Attach to table → Check job status → Detach from table → Drop policy
```

<a id="retention-policy"></a>

## Retention Policy

Before defining a production policy, review legal retention obligations, recovery requirements,
hourly ingestion volume, and deletion load together. Do not choose `INTERVAL` using a fixed ratio.
Use an interval sufficiently longer than the deletion time measured in production.

Check policies and their attachment state in these views:

```sql
SELECT * FROM M$RETENTION;
SELECT USER_NAME, TABLE_NAME, POLICY_NAME, STATE,
       LAST_DELETED_TIME, START_TIME, NEXT_RUN_TIME
  FROM V$RETENTION_JOB;
```

<a id="create-retention-policy"></a>
<a id="retention-policy-create-retention-policy"></a>

### Create a retention policy

```sql
CREATE RETENTION policy_name
    DURATION duration_value {MONTH|DAY|HOUR|MIN|SEC}
    INTERVAL interval_value {DAY|HOUR|MIN|SEC};
```

`DURATION` accepts units from months to seconds; `INTERVAL` accepts `DAY` through `SEC`. `MONTH`
means a fixed 30 days, not a calendar month. For policies where calendar boundaries matter, such
as legal retention, convert the period to `DAY` and verify the actual deletion cutoff. For exact
parser syntax and supported table types, see
[RETENTION Syntax](/dbms/reference/sql/syntax/retention-syntax/).

For example, this policy retains 30 days of data and processes eligible deletions once a day.

```sql
CREATE RETENTION policy_30d DURATION 30 DAY INTERVAL 1 DAY;
SELECT * FROM M$RETENTION WHERE POLICY_NAME = 'POLICY_30D';
```

Create and drop policies as SYS. Attaching or detaching a policy requires the target table's DDL privileges.
Check privileges and the change scope before using a production account.

<a id="retention-policy-retention-policy"></a>

### Attach a policy to a table

```sql
ALTER TABLE sensor_tag ADD RETENTION policy_30d;

SELECT USER_NAME, TABLE_NAME, POLICY_NAME, STATE
  FROM V$RETENTION_JOB
 WHERE TABLE_NAME = 'SENSOR_TAG';
```

A table can have only one policy. TAG tables determine data age using `BASETIME`; LOG tables
use `_ARRIVAL_TIME`. Deletion runs at the configured interval, not immediately upon attachment.

<a id="retention-start-at"></a>

### Specifying the First-Run Time

{{< dbms_since "v8.9.0" >}}

| Setting | Role | Where it is specified |
|---|---|---|
| DURATION | The period for which data is kept | CREATE RETENTION |
| INTERVAL | The interval at which the deletion job runs | CREATE RETENTION |
| START AT | The first-run reference for that table's job | ALTER TABLE ... ADD RETENTION |

The start reference is not a property of the shared policy but **a property of the per-table
retention job**.
It is used in both the Standard and Cluster Editions, and the existing table type and privilege
scope are unchanged.
A job with START AT performs no deletion before its first scheduled time.
A table can be attached to only one policy, so if one is already attached, detach it first and
then pick an example.
Subsequent deletion jobs remove data according to the configured retention period, so verify this
on a dedicated exercise table.

#### Starting from a Night-Time Hour

Assume an existing table sensor_tag and a policy_30d not yet attached.

```sql
ALTER TABLE sensor_tag ADD RETENTION policy_30d START AT '02:00';
```

The time is exactly five characters of 24-hour `HH:MI` in the server time zone.
The start date is decided from the moment the command actually runs.

| When the command runs | START AT | First-run reference |
|---|---|---|
| Today 01:00 | '02:00' | Today 02:00 |
| Today 03:00 | '02:00' | Tomorrow 02:00 |
| Today 02:00 | '02:00' | Tomorrow 02:00 |

When the specified time is at or before the current time, it moves to the next day. The example
with an INTERVAL of 1 DAY repeats every 24 hours from that first reference; it is not a calendar
schedule that keeps the same local time across DST changes.

#### Starting from a Specific Future Date

This is a separate way of attaching the policy from the example above. Replace the date with the
future date you want in actual operation.

```sql
ALTER TABLE sensor_tag ADD RETENTION policy_30d
    START AT TO_DATE('2099-01-02 02:00:00', 'YYYY-MM-DD HH24:MI:SS');
```

Use only string constants for TO_DATE's date and format. A date and time at or before the present
is an error. NULL, a bind, NOW, a general expression, and a subquery are not supported as START AT
input.
`TO_DATE('2099-01-02 02:00:00')` without a format uses the session's DEFAULT_DATE_FORMAT, so state
the format explicitly when you want the date to be unambiguous.

#### Different Start Times per Table under the Same Policy

Assume sensor_tag_a and sensor_tag_b are existing independent tables with no retention attached.

```sql
ALTER TABLE sensor_tag_a ADD RETENTION policy_30d START AT '02:00';
ALTER TABLE sensor_tag_b ADD RETENTION policy_30d START AT '03:00';
```

Even with the same retention period and run interval, the first-run reference differs per table.

#### Time Zones and Prepared Statements

START AT is interpreted in the **server time zone**, not the client or session time zone.
Do not confuse this with how a plain TO_DATE in a SELECT interprets time zones. Using the session's
date format when the format is omitted and interpreting the start time in the server time zone are
two separate rules.
A registered start reference is stored as an absolute time, so it is not recomputed to the same
local time when the server time zone changes.

PREPARE checks the input's syntax, constant types, and argument count. The value format, the range,
the today-or-tomorrow decision, and whether the time is in the future are checked at EXECUTE. Even
if the date was in the future at PREPARE time, it is an error if it has passed by EXECUTE. A rerun
does not reuse the start reference fixed by a previous execution.

<a id="retention-schedule"></a>

### Run Period and Deletion Cutoff

Writing the first-run reference as T0 and the INTERVAL as I, the schedule is as follows.

```text
T0 → T0+I → T0+2I → T0+3I → ...
```

Even when a job takes a long time, its completion time does not become the new reference. It moves
to the first scheduled time of the original period that falls after the successful job ended. For
example, with a 00:00 reference and a one-hour interval, if the 01:00 occurrence finishes at 02:10,
the next scheduled run is 03:00. The skipped 02:00 occurrence is not additionally run back to back.

**The deletion cutoff is the actual job run time minus DURATION.** START AT does not change the
retention period, nor the TAG `BASETIME` and LOG `_ARRIVAL_TIME` basis. Do not read the scheduled
time, the actual start and completion times, and the deletion cutoff as the same value.

An error is retried with the existing backoff, and the scheduled time is not advanced as if the
occurrence had completed before it succeeds. Even if the system clock moves backwards, a completed
slot is not scheduled again.
If a period conversion or slot computation exceeds the representable range, it is an error; it
does not wrap around to a wrong time.
Because of load and retries, an actual job can start later than its scheduled time.

<a id="retention-restart"></a>

### Restarts and Delayed Occurrences

The start reference and the next scheduled time are persisted, so the original period is kept
across a restart.

| State at restart | Handling |
|---|---|
| The next scheduled time is in the future | Wait until that time |
| The next scheduled time has passed | Run once, then return to the next future time of the original period |
| Several occurrences were missed | They are not run back to back, once per miss |

With a 00:00 reference and a one-hour interval, if the incomplete occurrence is 01:00 and the
server restarts at 01:20, it runs once. If that finishes at 01:21, the next scheduled run is 02:00.

If a failure occurs after a successful DELETE but before the next scheduled time is stored, the
deletion for the same occurrence can run again. Conversely, once the next scheduled time has been
committed, the stored occurrence is not rolled back merely because a later cleanup step failed.
There is no guarantee that an occurrence runs exactly once.
In a Cluster, the first reference is propagated commonly, but the next scheduled time that follows
a completed run is managed per broker. For failover and state checks, see
[Cluster operations](../cluster/#retention-schedule-cluster).

<a id="retention-change-start"></a>

### Changing the Start Time

Detach the existing attachment and register it again with the new time. There is no separate ALTER
syntax for changing only the start time.

```sql
ALTER TABLE sensor_tag DROP RETENTION;
ALTER TABLE sensor_tag ADD RETENTION policy_30d START AT '03:00';
```

The two commands are independent, so between them no retention job is attached to the table.
The re-registered job builds its schedule from the new first reference. Detaching does not restore
data that has already been deleted.

<a id="detach-retention-policy"></a>
<a id="retention-policy-detach-retention-policy"></a>

### Detach a policy from a table

```sql
ALTER TABLE sensor_tag DROP RETENTION;
```

Detaching stops automatic deletion but does not recover data already deleted. After detaching,
verify that the target table no longer appears in `V$RETENTION_JOB`.

<a id="delete-retention-policy"></a>
<a id="retention-policy-delete-retention-policy"></a>

### Drop a retention policy

First detach the policy from every table that uses it, then drop the policy object.

```sql
SELECT USER_NAME, TABLE_NAME
  FROM V$RETENTION_JOB
 WHERE POLICY_NAME = 'POLICY_30D';

-- Run after detaching the policy from each returned table
DROP RETENTION policy_30d;
```

`ALTER TABLE ... DROP RETENTION` detaches the policy from a table; `DROP RETENTION` deletes the
policy object. A policy still in use cannot be dropped.

<a id="applicable-privileges-retention-sys"></a>
<a id="retention-policy-applicable-privileges-retention-sys"></a>

### Scope and privileges

| Table type | Supported |
|---|---|
| TAG, KV, LOG | Yes |
| TRANSACTION, VOLATILE, LOOKUP | No |

If the policy administrator and table owner are different accounts, validate the actual
privilege configuration before production use. For another owner's table, explicitly grant
only the required privileges.

<a id="execution-status-check-state-retention"></a>
<a id="retention-policy-execution-status-check-state-retention"></a>

### Check job status

```sql
SELECT USER_NAME, TABLE_NAME, POLICY_NAME, STATE,
       LAST_DELETED_TIME, START_TIME, NEXT_RUN_TIME
  FROM V$RETENTION_JOB
 ORDER BY USER_NAME, TABLE_NAME;
```

`STATE` is the job's current state. `LAST_DELETED_TIME` is the cutoff used by the last deletion
job, not its wall-clock completion time. To verify actual deletion, check both the oldest
timestamp in the target table and the row count trend.
| State column | Meaning |
|---|---|
| START_TIME | Initial execution reference |
| NEXT_RUN_TIME | Scheduled time of the current unfinished occurrence |
| LAST_DELETED_TIME | Cutoff of the last successful DELETE |

Without START AT, START_TIME and NEXT_RUN_TIME are both NULL.
NEXT_RUN_TIME can be in the past while the job is running, delayed, or retrying.
Immediately after registration, START_TIME and NEXT_RUN_TIME are equal.
Confirm actual deletion against the target data as well.

See [the catalog's full column definitions](/dbms/reference/system-catalog/virtual-table-full/#vretention_job).

### Upgrades and Backups

A meta upgrade that stores the start basis and the next scheduled time is required. Existing jobs are
kept without a start time, and the upgraded meta cannot be run by an older engine that does not
support it.
A physical backup and restore preserve the schedule and apply the restart rules after the restore as
well.
The retention worker does not run on a MOUNTed database. The existing restrictions on a logical
RESTORE of an image containing retention are kept.

- [The retention schedule during backup and restore](../backup-restore-mount/#retention-backup-schedule)
- [Meta upgrade compatibility](/dbms/reference/support-scope-constraints/compatibility-version/#retention-start-at-compatibility)
