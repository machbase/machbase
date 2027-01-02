---
type: dbms
title: "Delete points and reclaim space"
weight: 170
toc: true
description: "Retire points while preserving shared objects"
nextstep: backup/policy
---

{{< dbms_since "v9.0.0" >}} Standard Edition

{{< dbms-lab "reclaim" "Simulate object sharing and reclaim" >}}

The exercise uses equal-sized example objects. A single remaining reference keeps the entire object. Logical size and reclaimed space differ.

## Check before and after deletion {#drop}

> **Deleting full makes that point unrecoverable.** Uncomment only after completing the labs and verifying a separate copy. Unmount and finish dependent operations first.

[10-cleanup.sql](/assets/dbms/backup/10-cleanup.sql)

```sql
VERIFY BACKUP '/backup/sales/inc1';
-- DROP BACKUP '/backup/sales/full';
SHOW BACKUP '/backup/sales';
VERIFY BACKUP '/backup/sales/inc1';
-- RECLAIM BACKUP '/backup/sales';
```

DROP takes one point. Objects needed by inc1 stay, which can prevent path reuse. The original full name cannot be reused for a later incremental in that group.

## RECLAIM {#reclaim}

Deletion cleans unused objects automatically. After interruption or deferral SYS can reclaim at the **parent**. Checks of references, deletion records and checksums incur S3 reads. Recover uncertain metadata first.
