---
type: dbms
title: "Backups, restores and file retention"
weight: 87
toc: true
description: "Compare stage definitions, grants and files after logical and full restores."
nextstep: stage/transfer-errors
---

{{< dbms_since "v9.0.0" >}} Standard Edition

> **Database backups exclude stage files.** Copy them to independent storage and verify the contents. Even copies in another Internal stage on the same instance will not return after a full restore.

## Before migration {#format}

Standard with global stages requires QP catalog format 4. Earlier databases cannot be opened directly and earlier-format backups cannot be restored. Preserve the originals, export data, files, definitions and grants on the old system and verify them in a separate new database.

## Effects of each operation {#scope}

| Operation | Result |
|---|---|
| USE · DROP DATABASE · REPLACE | Existing stages, grants and files stay in place |
| Restart | Same generation and files |
| Logical backup and restore | Excludes definitions, grants and files. Uses the current instance’s stages and grants |
| Full instance restore | Retains definitions and explicit grants. Personal and Internal storage starts empty in a new generation. External stages are disabled |
| Mounted backup | Blocks file access through stages and dependent views |

Logical restore requires the generation, ID, name, owner ID and owner name of each stage used by a view to match the backup. Recreating the name changes the ID. `REMAP OWNER` changes view ownership without changing stage ownership.

## After a full restore {#verify}

```sql
SELECT STAGE_ID, OWNER_NAME, NAME, STAGE_TYPE, ENABLED, CAN_READ, CAN_WRITE
FROM M$SYS_STAGES ORDER BY OWNER_NAME, NAME;
```

1. [Reimport](/dbms/stage/backup/#backup) personal and Internal files from independent copies. Do not attach an old generation directly.
2. Even SYS cannot open an External stage with `ENABLED=0`. Verify the path and profile, register a new stage and grant access. To reuse a name, save dependent view definitions, remove those views and the old registration, then recreate the stage and views.
3. Check listings and sample values as the intended user. [Migrate earlier syntax](/dbms/reference/support-scope-constraints/compatibility-version/#stage-global)

## GET → PUT {#preserve}

Before restore, use [GET](/dbms/stage/transfer/) to preserve and verify files on independent storage. Finish or cancel transfers before snapshot recovery. Recreate folders and upload with PUT after restore. ROLLBACK cannot undo completed transfers.

## S3 · BACKUP {#backup-destination}

An External S3 stage can be a destination for [online backups](/dbms/backup/stage/). Personal, Internal and local stages cannot. Avoid deleting backup files with ALTER STAGE. [Delete a point](/dbms/backup/cleanup/)
