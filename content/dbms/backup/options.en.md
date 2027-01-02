---
type: dbms
title: "Compression and parallelism"
weight: 90
toc: true
description: "Choose LZ4 and worker limits"
nextstep: backup/show
---

{{< dbms_since "v9.0.0" >}} Standard Edition

```sql
BACKUP DATABASE SALES INTO DISK = '/backup/sales/compressed'
    WITH (COMPRESSION = LZ4, PARALLEL = 8);
SHOW BACKUP '/backup/sales/compressed';
```

DISK and S3 default to COMPRESSION = NONE and PARALLEL = 4. Use an integer from 1 to 32. Available memory may reduce actual concurrency.

LZ4 stores compressed blocks only when smaller. Incremental backups apply it only to new blocks. Reused blocks keep their original encoding.

Change one setting per fresh path on the same data. Compare [ELAPSED_MS, UPLOADED_BYTES and REUSED_BYTES](/dbms/backup/monitor/) with CPU, network and ingest latency.
