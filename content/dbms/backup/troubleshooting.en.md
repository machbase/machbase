---
type: dbms
title: "Troubleshooting and retries"
weight: 200
toc: true
description: "Diagnose failures while preserving the source"
nextstep: backup/migration
---

{{< dbms_since "v9.0.0" >}} Standard Edition

Preserve the failed path and logs. Use a fresh destination while the outcome is uncertain.

```sql
SHOW BACKUP '/backup/sales';
SELECT URI, STATE, LAST_ERROR FROM V$BACKUP_HISTORY
WHERE URI LIKE '/backup/sales/%' ORDER BY START_TIME DESC;
SELECT URI, STATE FROM V$BACKUP_JOBS;
```

| Symptom | Next action |
|---|---|
| PENDING | Compare history with the published path. Restore connectivity, pause the policy and check again. |
| ACCESS_DENIED · STAGE_CHANGED | Check DB rights, registration ID, profile endpoint and storage permissions. |
| In use | Check mounts and cursors. Wait for verification, restore and incrementals. |
| SOURCE_CHANGED or checksum error | Recover all of COPY_PATH from a good copy. Verify every point. |
| S3 request failed | Compare operation and http with storage logs. Check credentials and grants for 401/403. |
| Policy failure | Inspect LAST_ERROR and source IDs. Execute the enabled policy and verify its output. |

Do not edit or delete reservations, manifests or shared objects by hand. [Restore diagnosis](/dbms/troubleshooting/recovery-backup/)

## Diagnostic examples {#diagnostics}

| Diagnostic | What to check |
|---|---|
| `ERR-02317` | Missing DB name in a user DB or different parents for AFTER. |
| `ERR-02848` · INVALID_OPTION | Inspect the message for an instance mount, range base, damaged manifest or invalid S3 stage. |
| `ERR-02031` · Resource busy | Wait for overlapping operations on the source and run steps in sequence. |
