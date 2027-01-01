---
type: dbms
title: "Operate and troubleshoot stages"
weight: 95
toc: true
description: "Diagnose denied access, name conflicts, uncertain writes and disabled stages after a restore."
nextstep: files
aliases:
  - /dbms/files/stage/operations/
---

{{< dbms_since "v9.0.0" >}} Standard Edition

[Troubleshoot PUT and GET](/dbms/stage/transfer-errors/)

If a file worked yesterday, start with these checks in the
**affected account and instance**. An administrator may see different results.

```sql
SHOW STAGES;
SELECT OWNER_NAME, NAME, ENABLED, ACCESS_MODE, CAN_READ, CAN_WRITE
FROM M$SYS_STAGES
WHERE OWNER_NAME = 'SYS' AND NAME = 'PLC_DATA';
```

| Result | Next step |
|---|---|
| No rows | Check the instance and owner. Ask the administrator to check the definition and grants. |
| `ENABLED=0` | Check the [full restore](#restore). Even SYS cannot open files through this stage. |
| `CAN_READ=0` | Check [ownership and grants](/dbms/stage/privileges/) for READ. |
| `CAN_READ=1` | Check file name case and access for both the database server and storage account. |

## Before you retry {#errors}

If the count looks low, check [listing permissions](/dbms/stage/listing/#listing-errors).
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

## Checks after restore {#restore}

Logical restore leaves instance stages unchanged. After a full restore, [reimport files and register External stages](/dbms/stage/restore/#verify). For `STAGE_QUOTA`, check [usage and reservations](/dbms/stage/usage/).

## Recover from a partial move {#partial}

Changes run once at execution. Preparing, describing or fetching does not repeat them. They leave the current transaction open and cannot be rolled back.

Suppose a move from DATA to LAB_BACKUP copied the target but failed to remove the source.

```sql
ALTER STAGE SYS.DATA RENAME DIRECTORY 'incoming' TO '@SYS.LAB_BACKUP/archive';
```

1. On `PARTIAL_SUCCESS`, stop retries. Record the count, failed path and reason from `MESSAGE`. Check server logs after a disconnect.
2. Compare relative names and sizes on both sides. Verify actual content and check for source changes as well.
3. Copy only missing files to fresh targets. Remove individual sources only after verifying the complete destination and unchanged originals.

```sql
SELECT RELATIVE_PATH, SIZE_BYTES FROM READ('@SYS.DATA/', 'stage.recursive=true')
WHERE RELATIVE_PATH LIKE 'incoming/%' ORDER BY RELATIVE_PATH;
SELECT RELATIVE_PATH, SIZE_BYTES FROM READ('@SYS.LAB_BACKUP/', 'stage.recursive=true')
WHERE RELATIVE_PATH LIKE 'archive/%' ORDER BY RELATIVE_PATH;
```

Across filesystems, a move verifies the copy before removing the source. A move from a custom S3 endpoint preserves the original and reports partial success because conditional deletion cannot be guaranteed.

If only `b.csv` is missing at the destination and `archive/` exists in LAB_BACKUP, copy that one file. Leave the existing `a.csv` alone.

```sql
ALTER STAGE SYS.DATA COPY FILE 'incoming/b.csv' TO '@SYS.LAB_BACKUP/archive/b.csv';
SELECT RELATIVE_PATH, SIZE_BYTES FROM '@SYS.LAB_BACKUP/archive/' ORDER BY RELATIVE_PATH;
```

## Active files and missing roots {#busy}

- `Resource busy` — Close cursors and check dependent views before renaming or dropping a stage. `IF EXISTS` keeps this check.
- `SOURCE_CHANGED` — Local Linux deletion with CASCADE can succeed during another session’s read. Close readers first or the next fetch may fail.
- `IO_ERROR` — Removing the root in the OS leaves grants and registration intact. The database does not recreate it. Reusing the path may expose new files to previous users.
