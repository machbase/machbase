---
type: dbms
title: "Monitoring and capacity planning"
weight: 190
toc: true
description: "Job and storage metrics and space estimates"
nextstep: backup/troubleshooting
---

{{< dbms_since "v9.0.0" >}} Standard Edition

Run as SYS. Compare history by URI with the [actual image](/dbms/backup/show/). [Columns and types](/dbms/reference/system-catalog/backup/)

[11-monitor.sql](/assets/dbms/backup/11-monitor.sql)

```sql
SELECT URI, STATE, FILE_COUNT, LOGICAL_BYTES, UPLOADED_BYTES
    FROM V$BACKUP_JOBS;
SELECT URI, BACKUP_TYPE, STATE, START_TIME, ELAPSED_MS, LAST_ERROR
    FROM V$BACKUP_HISTORY ORDER BY START_TIME DESC;
SELECT URI, LOGICAL_BYTES, REUSED_BYTES, COMPRESSION_RATIO
    FROM V$BACKUP_STORAGE;
SELECT URI, USER_READ_BYTES, USER_UPLOADED_BYTES, META_READ_BYTES,
       TX_ROWS_READ, LOOKUP_ROWS_READ, REUSED_BYTES, REBUILT_BYTES
    FROM V$BACKUP_CHANGE_TRACKING;
SELECT URI, STATE, RECLAIMED_BYTES FROM V$BACKUP_RECLAIM;
SELECT POLICY_NAME, STATE, NEXT_RUN, RUN_COUNT, LAST_ERROR
    FROM V$BACKUP_POLICIES;
```

## Estimate storage {#space}

For 100 GiB logical, 80 GiB reused and 10 GiB uploaded, the compression ratio is (100 − 80) ÷ 10 = 2. Summing logical sizes overstates shared space.

- Blocks are at most 1 MiB and objects 16 MiB. TRANSACTION and LOOKUP track ranges of 4,096 row IDs, so one edit can cause multiple reads.
- Even S3 backup can require local TRANSACTION snapshots. Measure minimum free space in a trial and allow for concurrent ingest and growth.
- Mounted LOG, TAG, KV and TRANSACTION use range reads with a shared cache up to 256 MiB. LOOKUP and TAG metadata load fully per mount.
- END_TIME and LAST_ERROR in RECLAIM describe the original backup. Check the reclaim command itself for success.
