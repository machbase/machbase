---
type: dbms
title: "Integrity checks · VERIFY"
weight: 110
toc: true
description: "Check shared blocks and rehearse recovery"
nextstep: backup/mount
---

{{< dbms_since "v9.0.0" >}} Standard Edition

As SYS check the [first image](/dbms/backup/first/). After the incremental lab the second command also checks reused data.

```sql
VERIFY BACKUP '/backup/sales/full';
VERIFY BACKUP '/backup/sales/inc1';
```

1. Use SHOW BACKUP to check scope, source, timestamp and copy state.
2. VERIFY BACKUP checks the manifest, file layout, block lengths, decompression and checksums. A mount query can leave unread ranges. Budget for S3 reads including shared blocks.
3. Rehearse restore, restart, sample queries and writes separately. Check destination accounts and [restore restrictions](/dbms/backup/online/#limits).

On error preserve the source and [locate a good copy](/dbms/backup/troubleshooting/).
