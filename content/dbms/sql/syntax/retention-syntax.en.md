---
type: dbms
title: RETENTION policies and start times
weight: 160
toc: true
description: Set how long data stays, how often deletion runs, and when the first run starts. Check how to detach the policy.
aliases:
  - /dbms/reference/sql/syntax/retention-syntax/
  - /dbms-9.0/reference/sql/syntax/retention-syntax/
---

{{< dbms_since >}}

RETENTION policies periodically delete expired data from TAG, KV, and LOG tables. They do not apply
to TRANSACTION, LOOKUP, or VOLATILE.

First define the retention period and run interval with `CREATE RETENTION`. Then attach the policy to the target table with `ALTER TABLE ... ADD RETENTION`. Creating a policy alone does not start deleting rows.

| Question | Where to specify it | Example |
|---|---|---|
| How long to retain data | `DURATION` in the policy | `1 DAY` keeps the last day of data |
| How often to delete data | `INTERVAL` in the policy | `1 HOUR` runs the job hourly |
| When to run for the first time | `START AT` when attaching to the table | `'02:00'` starts at the next 2 a.m. in server time |

> Once a policy is attached, existing data is also eligible for deletion. Check backups and the target time range first.
> The statements on this page illustrate individual forms. To run the steps in order, use the [complete example](#complete-example).

<a id="create-retention"></a>

## Creating a RETENTION policy {#creating-a-retention-policy}

{{< sql_syntax name="retention" >}}

```text
create_retention_stmt ::=
    'CREATE RETENTION' policy_name
    'DURATION' positive_integer ( 'MONTH' | 'DAY' | 'HOUR' | 'MIN' | 'SEC' )
    'INTERVAL' positive_integer ( 'DAY' | 'HOUR' | 'MIN' | 'SEC' )
```

| Parameter | Description |
|----------|------|
| `policy_name` | Policy name |
| `DURATION duration MONTH\|DAY\|HOUR\|MIN\|SEC` | Data retention period (`MONTH` is a fixed 30 days) |
| `INTERVAL interval DAY\|HOUR\|MIN\|SEC` | Deletion execution interval |

```sql
-- Keep one day of data and run deletion every hour
CREATE RETENTION policy_1d_1h DURATION 1 DAY INTERVAL 1 HOUR;

-- Keep 30 days of data and run deletion daily
CREATE RETENTION policy_30d_1d DURATION 30 DAY INTERVAL 1 DAY;

-- Keep three months of data and run deletion daily
CREATE RETENTION policy_3m_1d DURATION 3 MONTH INTERVAL 1 DAY;
```

<a id="drop-retention"></a>

## Dropping a RETENTION policy {#dropping-a-retention-policy}

```text
drop_retention_stmt ::= 'DROP RETENTION' policy_name
```

[Detach the policy](#detaching-a-retention-policy-from-a-table) from every table that uses it before running this command. Keep `policy_1d_1h` if you plan to use it in a later example.

```sql
DROP RETENTION policy_1d_1h;
```

## Assigning a RETENTION policy to a table {#assigning-a-retention-policy-to-a-table}

```text
alter_table_add_retention_stmt ::=
    'ALTER TABLE' table_name 'ADD RETENTION' policy_name
    [ 'START AT' start_time ]

start_time ::= 'HH:MI'
             | TO_DATE('datetime_string')
             | TO_DATE('datetime_string', 'format_string')
```

```sql
ALTER TABLE sensor_tag ADD RETENTION policy_1d_1h;
```

<a id="retention-start-at-syntax"></a>

<a id="input-format-for-start-at-ref"></a>

### Input format for START AT {#input-format-for-start-at}

{{< dbms_since "v9.0.0" >}}

START AT specifies the first-run reference for a per-table retention job in DBMS 9.0.
It is not specified on CREATE RETENTION. When omitted, the existing execution and error retry
behavior is kept.

| Form | Meaning and validation |
|---|---|
| 'HH:MI' | Exactly 5 characters, 00:00 to 23:59. Combined with the server's current date at run time. If it is at or before now, the next day is used |
| TO_DATE('string') | A date and time in the future relative to the moment of execution. When the format is omitted, the session's DEFAULT_DATE_FORMAT is used |
| TO_DATE('string','format') | A future date and time parsed explicitly from two string constants |

Every start time is interpreted in the server time zone, not in the client or session time zone.
PREPARE checks the syntactic form, the string constant types, and the argument count, while
EXECUTE checks the value format, the range, the date, and whether it is in the future. On a rerun,
the decision is made again as of that moment.

The following two commands are independent ways of assigning the policy. Adding again to a table
that is already assigned is an error.

```sql
ALTER TABLE sensor_tag ADD RETENTION policy_1d_1h START AT '02:00';
```

```sql
ALTER TABLE sensor_tag ADD RETENTION policy_1d_1h
    START AT TO_DATE('2099-01-02 02:00:00', 'YYYY-MM-DD HH24:MI:SS');
```

The year 2099 is an example. Replace it with the future date you will actually use.

### Rejected input {#rejected-input}

Assuming an existing sensor_tag and a policy not yet assigned, the SQL below is error SQL to be
kept separate from the working exercises.

```sql
ALTER TABLE sensor_tag ADD RETENTION policy_1d_1h START AT '24:00';
ALTER TABLE sensor_tag ADD RETENTION policy_1d_1h START AT '2:00';
ALTER TABLE sensor_tag ADD RETENTION policy_1d_1h START AT '02:00:00';
ALTER TABLE sensor_tag ADD RETENTION policy_1d_1h START AT NULL;
ALTER TABLE sensor_tag ADD RETENTION policy_1d_1h START AT NOW;
ALTER TABLE sensor_tag ADD RETENTION policy_1d_1h START AT ?;
ALTER TABLE sensor_tag ADD RETENTION policy_1d_1h
    START AT TO_DATE('2000-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS');
```

The scheduler rejects invalid formats, out-of-range dates and intervals, NULL, general expressions, subqueries, bind parameters, and nonconstant TO_DATE arguments. A specified date and time must be in the future. When you give only HH:MI and it equals the current execution time, the job moves to the next day.

### Schedule and state {#schedule-and-state}

The schedule follows `START AT` and `INTERVAL`. If an hourly job starting at 02:00 finishes at 02:12, the next run is still scheduled for 03:00. Even after a restart misses several runs, the job runs once and returns to its original schedule. The `DURATION` cutoff uses the actual execution time.

In [the operations examples](/dbms/operations/admin/policy-data-retention/#retention-start-at),
check the time zone, DST, restart, and change procedures.

## Detaching a RETENTION policy from a table {#detaching-a-retention-policy-from-a-table}

```text
alter_table_drop_retention_stmt ::=
    'ALTER TABLE' table_name 'DROP RETENTION'
```

```sql
ALTER TABLE sensor_tag DROP RETENTION;
```

## Listing RETENTION policies {#listing-retention-policies}

If `M$RETENTION` lists a policy but `V$RETENTION_JOB` has no entry for the table, check whether the policy is attached. Before 9.0, omit `START_TIME` and `NEXT_RUN_TIME` from the second query.

```sql
-- Query all RETENTION policies
SELECT * FROM M$RETENTION;

-- Check assigned jobs and the last deletion cutoff by table
SELECT USER_NAME, TABLE_NAME, POLICY_NAME, STATE,
       LAST_DELETED_TIME, START_TIME, NEXT_RUN_TIME
  FROM V$RETENTION_JOB
 ORDER BY USER_NAME, TABLE_NAME;
```

## Complete example {#complete-example}

Run once in a new, dedicated practice database with no policy or table of the same name.
If either object exists, stop and choose different names.

```sql
-- 1. Create a RETENTION policy that keeps one day of data and runs hourly
CREATE RETENTION ret_1d DURATION 1 DAY INTERVAL 1 HOUR;

-- 2. Create a TAG table
CREATE TAG TABLE sensor_tag (
    name  VARCHAR(40) PRIMARY KEY,
    time  DATETIME BASETIME,
    value DOUBLE SUMMARIZED
);

-- 3. Attach the per-table job, starting at a night-time hour
ALTER TABLE sensor_tag ADD RETENTION ret_1d START AT '02:00';

-- 4. Check the original basis and the current pending run
SELECT TABLE_NAME, START_TIME, NEXT_RUN_TIME
  FROM V$RETENTION_JOB WHERE TABLE_NAME = 'SENSOR_TAG';

```

Check for one `SENSOR_TAG` row and a start time pointing to the next 02:00. After verifying the schedule, run the cleanup statements below. If detaching fails, stop before the next statement and recheck the job state and policy in use.

```sql
-- 5. Detach the policy
ALTER TABLE sensor_tag DROP RETENTION;

-- 6. Drop the policy
DROP RETENTION ret_1d;

-- 7. Clean up the exercise table you created
DROP TABLE sensor_tag;
```

## Considerations {#considerations}

- RETENTION policies apply to LOG and TAG tables.
- KV tables are also supported.
- Only one policy can be assigned to a table.
- `MONTH` means a fixed 30 days, not a calendar month. If calendar boundaries matter, convert to `DAY` units and verify actual deletion cutoffs.
- Deleted rows cannot be recovered, so choose retention periods and execution intervals carefully. `DROP RETENTION` removes only the policy object after detachment from every table.
- `INTERVAL` schedules recurring deletion jobs. Workload and retries can delay the actual start.
- To change the start time, detach the policy with `ALTER TABLE ... DROP RETENTION` and reattach it with a new `START AT`. The table has no policy attached between these commands.
- NEXT_RUN_TIME identifies the current outstanding run. LAST_DELETED_TIME is the cutoff of the last successful deletion. Omitting START AT leaves START_TIME and NEXT_RUN_TIME NULL.
- Missing policies, unsupported table types, and duplicate policy assignments to one table cause errors.
- Detach an in-use policy from every table before dropping it.

## Related documentation {#related-documentation}

- [Role of Retention Policy](/dbms/concepts/features-concepts/#role-retention-policy) — Automatic data deletion concepts

- [V$RETENTION_JOB](/dbms/reference/system-catalog/virtual-table-full/#vretention_job) — The state column definitions
