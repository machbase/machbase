---
type: dbms
title: "V$BACKUP_* · Backup state and policies"
weight: 51
toc: true
description: "Column types and queries for six operational views."
nextstep: backup/monitor
---

{{< dbms_since "v9.0.0" >}} Standard Edition

SYS only. Fields ending in _BYTES use bytes. [Capacity planning and queries](/dbms/backup/monitor/)

## V$BACKUP_JOBS {#jobs}

```sql
SELECT URI, STATE, FILE_COUNT, LOGICAL_BYTES, UPLOADED_BYTES
    FROM V$BACKUP_JOBS;
```

| Column | Type | Meaning |
|---|---|---|
| `BACKUP_UUID` | VARCHAR | Backup point ID |
| `STORAGE` | VARCHAR | Medium |
| `SOURCE_NAME` | VARCHAR | Source name or ALL |
| `TABLE_NAME` | VARCHAR | Table name |
| `OWNER_NAME` | VARCHAR | Table owner |
| `DATABASE_NAME` | VARCHAR | Database name |
| `SCOPE_TYPE` | VARCHAR | Instance, database or table |
| `BACKUP_TYPE` | VARCHAR | Full, incremental or range |
| `URI` | VARCHAR | Storage path |
| `STATE` | VARCHAR | Current state |
| `START_TIME` | DATETIME | Start time |
| `ELAPSED_MS` | DOUBLE | Elapsed milliseconds |
| `PARALLELISM` | INTEGER | Parallelism setting |
| `FILE_COUNT` | LONG | Logical files |
| `OBJECT_COUNT` | LONG | Stored objects |
| `LOGICAL_BYTES` | LONG | Logical size |
| `USER_READ_BYTES` | LONG | User data read |
| `TX_ROWS_READ` | LONG | Transaction rows read |
| `LOOKUP_ROWS_READ` | LONG | Lookup rows read |
| `USER_UPLOADED_BYTES` | LONG | User data uploaded |
| `META_READ_BYTES` | LONG | Metadata read |
| `UPLOADED_BYTES` | LONG | Total uploaded |
| `REUSED_BYTES` | LONG | Reused data |
| `LAST_ERROR` | VARCHAR | Last error |


## V$BACKUP_HISTORY {#history}

```sql
SELECT URI, BACKUP_TYPE, STATE, START_TIME, ELAPSED_MS, LAST_ERROR
    FROM V$BACKUP_HISTORY ORDER BY START_TIME DESC;
```

| Column | Type | Meaning |
|---|---|---|
| `BACKUP_UUID` | VARCHAR | Backup point ID |
| `STORAGE` | VARCHAR | Medium |
| `SOURCE_NAME` | VARCHAR | Source name or ALL |
| `TABLE_NAME` | VARCHAR | Table name |
| `OWNER_NAME` | VARCHAR | Table owner |
| `POLICY_NAME` | VARCHAR | Policy name |
| `DATABASE_NAME` | VARCHAR | Database name |
| `DATABASE_ID` | LONG | Database ID |
| `SCOPE_TYPE` | VARCHAR | Instance, database or table |
| `BACKUP_TYPE` | VARCHAR | Full, incremental or range |
| `URI` | VARCHAR | Storage path |
| `STATE` | VARCHAR | Current state |
| `START_TIME` | DATETIME | Start time |
| `END_TIME` | DATETIME | Original backup end time |
| `ELAPSED_MS` | DOUBLE | Elapsed milliseconds |
| `PARALLELISM` | INTEGER | Parallelism setting |
| `COMPRESSION` | VARCHAR | Compression method |
| `FILE_COUNT` | LONG | Logical files |
| `OBJECT_COUNT` | LONG | Stored objects |
| `LOGICAL_BYTES` | LONG | Logical size |
| `USER_READ_BYTES` | LONG | User data read |
| `TX_ROWS_READ` | LONG | Transaction rows read |
| `LOOKUP_ROWS_READ` | LONG | Lookup rows read |
| `USER_UPLOADED_BYTES` | LONG | User data uploaded |
| `META_READ_BYTES` | LONG | Metadata read |
| `UPLOADED_BYTES` | LONG | Total uploaded |
| `REUSED_BYTES` | LONG | Reused data |
| `COMPRESSION_RATIO` | DOUBLE | Non-reused logical bytes divided by uploaded bytes |
| `CHANGE_BOUNDARY` | LONG | Change tracking boundary |
| `FIRST_BACKUP_UUID` | VARCHAR | First full backup ID |
| `SOURCE_UUID` | VARCHAR | Source ID |
| `TABLE_ID` | LONG | Table ID |
| `RECLAIMED_BYTES` | LONG | Cumulative reclaimed bytes |
| `LAST_ERROR` | VARCHAR | Last error |


## V$BACKUP_STORAGE {#storage}

```sql
SELECT URI, LOGICAL_BYTES, REUSED_BYTES, COMPRESSION_RATIO
    FROM V$BACKUP_STORAGE;
```

| Column | Type | Meaning |
|---|---|---|
| `BACKUP_UUID` | VARCHAR | Backup point ID |
| `STORAGE` | VARCHAR | Medium |
| `SOURCE_NAME` | VARCHAR | Source name or ALL |
| `TABLE_NAME` | VARCHAR | Table name |
| `OWNER_NAME` | VARCHAR | Table owner |
| `URI` | VARCHAR | Storage path |
| `STATE` | VARCHAR | Current state |
| `LOGICAL_BYTES` | LONG | Logical size |
| `UPLOADED_BYTES` | LONG | Total uploaded |
| `REUSED_BYTES` | LONG | Reused data |
| `COMPRESSION_RATIO` | DOUBLE | Non-reused logical bytes divided by uploaded bytes |
| `FILE_COUNT` | LONG | Logical files |
| `OBJECT_COUNT` | LONG | Stored objects |


## V$BACKUP_CHANGE_TRACKING {#change-tracking}

```sql
SELECT URI, USER_READ_BYTES, USER_UPLOADED_BYTES, META_READ_BYTES,
       TX_ROWS_READ, LOOKUP_ROWS_READ, REUSED_BYTES, REBUILT_BYTES
    FROM V$BACKUP_CHANGE_TRACKING;
```

| Column | Type | Meaning |
|---|---|---|
| `BACKUP_UUID` | VARCHAR | Backup point ID |
| `SOURCE_UUID` | VARCHAR | Source ID |
| `STORAGE` | VARCHAR | Medium |
| `SOURCE_NAME` | VARCHAR | Source name or ALL |
| `TABLE_NAME` | VARCHAR | Table name |
| `OWNER_NAME` | VARCHAR | Table owner |
| `DATABASE_NAME` | VARCHAR | Database name |
| `DATABASE_ID` | LONG | Database ID |
| `STATE` | VARCHAR | Current state |
| `URI` | VARCHAR | Storage path |
| `CHANGE_BOUNDARY` | LONG | Change tracking boundary |
| `USER_READ_BYTES` | LONG | User data read |
| `TX_ROWS_READ` | LONG | Transaction rows read |
| `LOOKUP_ROWS_READ` | LONG | Lookup rows read |
| `USER_UPLOADED_BYTES` | LONG | User data uploaded |
| `META_READ_BYTES` | LONG | Metadata read |
| `REUSED_BYTES` | LONG | Reused data |
| `REBUILT_BYTES` | LONG | Rebuilt data |


## V$BACKUP_RECLAIM {#reclaim}

```sql
SELECT URI, STATE, RECLAIMED_BYTES FROM V$BACKUP_RECLAIM;
```

| Column | Type | Meaning |
|---|---|---|
| `STORAGE` | VARCHAR | Medium |
| `SOURCE_NAME` | VARCHAR | Source name or ALL |
| `TABLE_NAME` | VARCHAR | Table name |
| `OWNER_NAME` | VARCHAR | Table owner |
| `BACKUP_UUID` | VARCHAR | Backup point ID |
| `URI` | VARCHAR | Storage path |
| `STATE` | VARCHAR | Current state |
| `END_TIME` | DATETIME | Original backup end time |
| `RECLAIMED_BYTES` | LONG | Cumulative reclaimed bytes |
| `LAST_ERROR` | VARCHAR | Last error |


## V$BACKUP_POLICIES {#policies}

```sql
SELECT POLICY_NAME, STATE, NEXT_RUN, RUN_COUNT, LAST_ERROR
    FROM V$BACKUP_POLICIES;
```

| Column | Type | Meaning |
|---|---|---|
| `POLICY_NAME` | VARCHAR | Policy name |
| `POLICY_UUID` | VARCHAR | Policy ID |
| `URI` | VARCHAR | Storage path |
| `FAILURE_COUNT` | LONG | Failure count |
| `STORAGE` | VARCHAR | Medium |
| `SOURCE_NAME` | VARCHAR | Source name or ALL |
| `TABLE_NAME` | VARCHAR | Table name |
| `OWNER_NAME` | VARCHAR | Table owner |
| `DATABASE_NAME` | VARCHAR | Database name |
| `SCOPE_TYPE` | VARCHAR | Instance, database or table |
| `STATE` | VARCHAR | Current state |
| `RUN_COUNT` | LONG | Successful runs |
| `LAST_RUN` | DATETIME | Last run |
| `NEXT_RUN` | DATETIME | Next scheduled run |
| `INTERVAL_SEC` | LONG | Interval in seconds |
| `DAILY_AT` | VARCHAR | Daily start time |
| `CRON_EXPR` | VARCHAR | Cron expression |
| `UTC_OFFSET` | INTEGER | Fixed UTC offset at creation |
| `FULL_EVERY` | LONG | Full backup frequency |
| `RETAIN_DAYS` | INTEGER | Retention days |
| `KEEP_LAST` | LONG | Minimum retained points |
| `PARALLELISM` | INTEGER | Parallelism setting |
| `COMPRESSION` | VARCHAR | Compression method |
| `LAST_ERROR` | VARCHAR | Last error |
