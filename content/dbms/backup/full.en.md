---
type: dbms
title: "Full backups and concurrent work"
weight: 60
toc: true
description: "Commit visibility and conflicting operations"
nextstep: backup/incremental
---

{{< dbms_since "v9.0.0" >}} Standard Edition

Omit AFTER and FROM … TO to save the entire selected scope to a new path. This captures SALES alone. To preserve all active databases use an [instance backup](/dbms/backup/offline/).

```sql
BACKUP DATABASE SALES INTO DISK = '/backup/sales/baseline';
VERIFY BACKUP '/backup/sales/baseline';
```

| Concurrent work | Behavior |
|---|---|
| Inserts, queries, LOOKUP updates | Can continue. |
| COMMIT / ROLLBACK | Only rows committed by the snapshot enter the image. Check later commits in the next backup. |
| DDL | Unrelated tables are allowed. Retry conflicting source drops or TAG/KV deletions after completion. |

Check [active jobs](/dbms/backup/monitor/) before repeating a backup on the same source or path. Record counts and totals with writes paused in the lab for reproducible comparisons.
