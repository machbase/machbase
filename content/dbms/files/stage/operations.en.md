---
type: dbms
title: "Operate and troubleshoot stages"
weight: 60
toc: true
description: "Diagnose denied access, name conflicts, uncertain writes and disabled stages after a restore."
nextstep: files/read
---

{{< dbms_since "v9.0.0" >}} Standard Edition

If a file worked yesterday, start with these checks in the
**affected account and logical database**. An administrator may see different results.

```sql
SHOW STAGES;
SELECT OWNER_NAME, NAME, ENABLED, ACCESS_MODE, CAN_READ, CAN_WRITE
FROM M$SYS_STAGES
WHERE OWNER_NAME = 'SYS' AND NAME = 'PLC_DATA';
```

| Result | Next step |
|---|---|
| No rows | Check the database and owner. Ask the administrator to check the definition and grants. |
| `ENABLED=0` | Check the [logical restore](#restore). Even SYS cannot open files through this stage. |
| `CAN_READ=0` | Check [ownership and grants](/dbms/files/stage/privileges/) for READ. |
| `CAN_READ=1` | Check file name case and access for both the database server and storage account. |

## Before you retry {#errors}

If the count looks low, check [listing permissions](/dbms/files/stage/listing/#listing-errors).
Inaccessible local entries are omitted from SELECT aggregates too. If `DESC '@SYS.PLC_DATA/'`
succeeds, still run SELECT to check actual access.

| Error or symptom | What to check or change |
|---|---|
| `ACCESS_DENIED` | Check mode, grants and storage permissions. Check for links or paths outside the registered root. |
| `UNSUPPORTED_OPERATION` | For HTTP(S), FTP(S) and TFTP, read a known relative path instead of listing files. |
| `DESTINATION_EXISTS` | The existing file is intact. Pick a new name. Stage output rejects `MODE REPLACE`. |
| `STAGE_CHANGED` | The referenced stage or grantee changed. Check the definition and account, close the old handle and prepare the SQL again. |
| `Resource busy` | Close open cursors and update dependent views first. |
| `COMPLETION_UNKNOWN` | Check for the output object and verify its contents in storage before deciding whether to send it again. |

Keep the original owner qualifier, such as `@SYS.PLC_DATA/…`, when reusing DESCRIBE examples or
[LeRobot media references](/dbms/files/read/formats/lerobot/#example-5) from a shared view. Removing
it can select a different stage with the same name.

### After reusing a stage name {#prepare-again}

If an administrator drops and recreates a stage after an application prepares SQL, the new stage has
a different ID. Even after READ is granted again, the old statement can fail with `ACCESS_DENIED` or
`STAGE_CHANGED`. Verify the current owner and grants, close the old statement handle and prepare a
new one.

## Restart and logical restore {#restore}

Stage definitions and grants survive a restart. Database backups exclude external files and profile
keys. Maintain those separately.

| Operation | Access to external files |
|---|---|
| Restore into another logical DB | Disabled by default, including with `REPLACE` alone |
| Restore with `INCLUDING STAGES` | Enables stages on restore. An unreadable required profile causes the restore to fail. |
| `MOUNT DATABASE` | No stage file access |

As SYS, verify that each location points to the intended storage on the destination server. Check
profiles and accounts before restoring. The example restores an existing backup into a
**new database**.

```sql
RESTORE DATABASE FACTORY_COPY FROM DISK = '/backup/factory'
    INCLUDING STAGES;
USE FACTORY_COPY;
SELECT OWNER_NAME, NAME, ENABLED, ACCESS_MODE, CAN_READ, CAN_WRITE
FROM M$SYS_STAGES ORDER BY OWNER_NAME, NAME;
```

Reinstalling a profile or changing the mode does not enable a disabled definition. After checking
the destination,
[restore with INCLUDING STAGES](/dbms/sql/syntax/backup-restore-mount-syntax/#restore) or register
another valid stage.
