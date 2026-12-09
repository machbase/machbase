---
type: docs
title: 'RETENTION syntax'
weight: 160
toc: true
aliases:
  - /dbms-8.9/reference/sql/syntax/retention-syntax/
---

{{< dbms_since >}}

RETENTION policies periodically delete expired data from TAG, KV, and LOG tables. They do not apply
to TRANSACTION, LOOKUP, or VOLATILE.

<a id="create-retention"></a>

## Creating a RETENTION Policy

```sql
create_retention_stmt ::=
    'CREATE RETENTION' policy_name
    'DURATION' positive_integer ( 'MONTH' | 'DAY' | 'HOUR' | 'MIN' | 'SEC' )
    'INTERVAL' positive_integer ( 'DAY' | 'HOUR' | 'MIN' | 'SEC' )
```

| Parameter | Description |
|----------|------|
| `policy_name` | Policy name |
| `DURATION duration MONTH\|DAY\|HOUR\|MIN\|SEC` | Data retention period (MONTH is a fixed 30 days) |
| `INTERVAL interval DAY\|HOUR\|MIN\|SEC` | Deletion execution interval |

```sql
-- Retain 1 day; delete every hour
CREATE RETENTION policy_1d_1h DURATION 1 DAY INTERVAL 1 HOUR;

-- Retain 30 days; delete daily
CREATE RETENTION policy_30d_1d DURATION 30 DAY INTERVAL 1 DAY;

-- Retain 3 months; delete daily
CREATE RETENTION policy_3m_1d DURATION 3 MONTH INTERVAL 1 DAY;
```

<a id="drop-retention"></a>

## Dropping a RETENTION Policy

```sql
drop_retention_stmt ::= 'DROP RETENTION' policy_name
```

```sql
DROP RETENTION policy_1d_1h;
```

## Assigning a RETENTION Policy to a Table

```sql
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

### The START AT Input Contract

{{< dbms_since "v8.9.0" >}}

START AT specifies the first-run reference for a per-table retention job in DBMS 8.9.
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

### Rejected Input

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

A format or range violation, NULL, a general expression, a subquery, a bind, and a non-constant
TO_DATE argument are not supported.
A date specification at or before the present is an error as well. Exceeding the representable
range of the date or the interval is also rejected as an error.
When an HH:MI equals the time of execution, it moves to the next day instead of raising an error,
which distinguishes it from a date specification.

### Schedule and State

Taking the T0 set by START AT as the reference, T0+n×INTERVAL is maintained. After a success, the
next scheduled run is the original slot that falls after the completion time. On a restart, a
missed occurrence runs once and then the original period resumes.
The deletion cutoff of DURATION is based on the actual run time; it is not changed to the
scheduled time.

In [the operations examples](/dbms/operations-configuration-recovery/policy-data-retention/#retention-start-at),
check the time zone, DST, restart, and change procedures.

## Detaching a RETENTION Policy from a Table

```sql
alter_table_drop_retention_stmt ::=
    'ALTER TABLE' table_name 'DROP RETENTION'
```

```sql
ALTER TABLE sensor_tag DROP RETENTION;
```

## Listing RETENTION Policies

Query system tables for registered policies and their assignments.

```sql
-- Query all RETENTION policies
SELECT * FROM M$RETENTION;

-- Check assigned jobs and the last deletion cutoff by table
SELECT USER_NAME, TABLE_NAME, POLICY_NAME, STATE,
       LAST_DELETED_TIME, START_TIME, NEXT_RUN_TIME
  FROM V$RETENTION_JOB
 ORDER BY USER_NAME, TABLE_NAME;
```

## Complete Example


Run once in a new, dedicated practice database with no policy or table of the same name.
If either object exists, stop and choose different names.

```sql
-- 1. Create a policy: retain 1 day and delete hourly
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

-- 5. Detach the policy
ALTER TABLE sensor_tag DROP RETENTION;

-- 6. Drop the policy
DROP RETENTION ret_1d;

-- 7. Clean up the exercise table you created
DROP TABLE sensor_tag;
```

## Considerations

- RETENTION policies apply to LOG and TAG tables.
- KV tables are also supported.
- Only one policy can be assigned to a table.
- MONTH means a fixed 30 days, not a calendar month. If calendar boundaries matter, convert to DAY units and verify actual deletion cutoffs.
- Deleted rows cannot be recovered, so choose retention periods and execution intervals carefully. DROP RETENTION removes only the policy object after detachment from every table.
- INTERVAL determines how often deletion runs; actual deletion can be slightly delayed.
- Change a start time by detaching the policy and adding it again with the new START AT. The table has no retention job between the two statements.
- NEXT_RUN_TIME is the current unfinished occurrence; LAST_DELETED_TIME is the last successful DELETE cutoff. Without START AT, START_TIME and NEXT_RUN_TIME are NULL.
- Missing policies, unsupported table types, and duplicate policy assignments to one table cause errors.
- Detach an in-use policy from every table before dropping it.

## Related Documentation

- [Role of Retention Policy](/dbms/core-concepts/features-concepts/#role-retention-policy) — Automatic data deletion concepts

- [V$RETENTION_JOB](/dbms/reference/system-catalog/virtual-table-full/#vretention_job) — The state column definitions
