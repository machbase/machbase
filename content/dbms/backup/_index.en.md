---
type: dbms
title: "Backup, mount and restore"
weight: 145
toc: true
description: "Choose a scope by recovery goal and verify backups on disk or S3."
nextstep: backup/first
---

{{< dbms_since "v9.0.0" >}} Standard Edition

A **backup** saves data and its structure at a particular point in time so you can recover from
a failure or an accidental change. The saved files and the information needed to recover them
form a **backup image**.

Suppose you back up two sensor readings in the morning and add a third in the afternoon. To
check the morning readings, **mount** the image. A mount gives it a read-only alias on the
running server, so you can compare the two saved rows with the three live rows.

To resume writing from the morning’s state, **restore** the image. A single-database image
restored under a new name gives you an independent, writable database. Recovering the entire
instance, including users and grants, requires an instance image and an offline restore.

{{< dbms-figure "backup-choices" >}}

## Which data does a backup keep? {#points}

A **full backup** saves everything in the selected scope. An **incremental backup** saves
changes since a full or incremental point and reuses unchanged data. Restoring the afternoon
incremental point gives you all three readings, including the new one.

{{< dbms-path "Two recovery points" "Morning full · 2 rows" "Add 1 row" "Incremental backup" "Restore afternoon · 3 rows" >}}

Use a **time-range backup** to retain observations for a specific interval. The table type
determines which time column governs selection. A range image cannot serve as an incremental
base.

## Choose a scope for recovery {#choose-scope}

The **scope** determines what you save. The **method** determines how you save it.
A full backup of SALES, for example, covers all data in SALES and leaves other databases out.

Machbase Standard uses the same backup format on disk and S3. The scope selected when you create the image determines which recovery commands you can use.

| Goal | Start the backup with | Mount | Restore |
|---|---|---|---|
| Entire instance | `BACKUP DATABASE` | No | Offline `machadmin -r` |
| Default DB only | `BACKUP DATABASE MACHBASEDB` | DB / TABLE | Restore to a user DB |
| User database | `BACKUP DATABASE SALES` | DB / TABLE | `RESTORE DATABASE` |
| One table | `BACKUP TABLE SYS.SENSOR` | DB / TABLE | Mount and copy selected rows |

> An omitted name creates an **instance** image even with one DB. User databases require an explicit name. [Migrate older formats](/dbms/backup/migration/) and preserve [stage files](/dbms/stage/restore/) separately.

[Lab ZIP](/assets/dbms/backup/backup-lab.zip) · [SQL reference](/dbms/sql/syntax/backup-restore-mount-syntax/) · [Troubleshooting](/dbms/backup/troubleshooting/)

## Prepare storage {#start}

{{< dbms-cards >}}
backup/first|First restore · SALES|Back up two readings and check a mount and a restored database.
backup/scope|Instance, database or table|Naming rules and supported table types
backup/disk|Disk paths and permissions|Dedicated directories, path restrictions and grants
backup/s3|Configure S3 and MinIO|Endpoints, regions, credentials and conditional writes
backup/stage|Use an S3 stage|Register VAULT and delegate access
{{< /dbms-cards >}}

## Create and verify {#create}

{{< dbms-cards >}}
backup/full|Full backups and concurrent work|Commit visibility and conflicting operations
backup/incremental|Incremental backups · AFTER|Save changes under the same parent and compare points.
backup/range|Time-range backups|Inclusive bounds and table-specific time keys
backup/options|Compression and parallelism|Choose LZ4 and worker limits
backup/show|Inspect points · SHOW BACKUP|Distinguish job history, directory listings and image details
backup/verify|Integrity checks · VERIFY|Check shared blocks and rehearse recovery
{{< /dbms-cards >}}

## Query, restore and migrate {#recover}

{{< dbms-cards >}}
backup/mount|Mount a database|Query past data through an alias
backup/mount-table|Mount a table|Compare a table with its historical copy
backup/online|Online database restore|Create a user database, map owners or replace a database
backup/offline|Offline instance restore|Recover the server with machadmin in a separate home
backup/transfer|Copy backups and migrate servers|Determine the copy boundary with COPY_PATH
{{< /dbms-cards >}}

## Operations and recovery {#operate}

{{< dbms-cards >}}
backup/cleanup|Delete points and reclaim space|Retire points while preserving shared objects
backup/policy|Automatic backup policies|Schedule runs, full backups and retention
backup/monitor|Monitoring and capacity planning|Job and storage metrics and space estimates
backup/troubleshooting|Troubleshooting and retries|Diagnose failures while preserving the source
backup/migration|Migrate from earlier versions|Review older images and scripts
{{< /dbms-cards >}}
