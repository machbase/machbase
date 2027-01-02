---
type: dbms
title: "Server administration and recovery"
weight: 30
toc: true
description: "Choose a procedure to check service status, change settings, or verify a recovery."
aliases:
  - /dbms/operations-configuration-recovery/
  - /dbms-9.0/operations-configuration-recovery/
---

{{< dbms_since >}}

**Server administration** keeps an instance accepting requests and storing data. **Recovery**
restores service and access to the data after a failure. Once the process starts, connect to the
intended database and check the last saved records.

[Server fails to start](/dbms/troubleshooting/server-connection/) · [License errors](/dbms/troubleshooting/express-3038/) · [Restore fails](/dbms/troubleshooting/recovery-backup/#restore-failed)

<a id="procedures-by-task-ref"></a>

## Procedures by task {#procedures-by-task}

{{< dbms-cards >}}
operations/admin/server-database|Start and stop an instance|Distinguish the server process from the physical database and test connectivity
operations/admin/diagnosis-observability|Check server health|Compare logs, sessions, running SQL, memory use, and disk activity
operations/admin/multi-database|Separate logical databases|Keep each plant’s data and privileges separate on one instance
operations/admin/configuration|Change server settings|Verify effective values, scope, and restart requirements
operations/admin/alter-system|Control running operations|Cancel statements, run checkpoints, clear caches, and check the impact
operations/admin/checklist-schema-alter|Change a schema|Check data, indexes, retention policies, and locks before and after DDL
operations/admin/policy-data-retention|Retain history and schedule deletion|Compare retention periods with actual deletion times and check schedules after a restart
backup|Backup and restore|Disk, S3, verification and schedules
operations/admin/cluster|Cluster operations|Check node roles, availability, replication, and failover
operations/license|Manage licenses|Check the installed license and Express storage thresholds
{{< /dbms-cards >}}

## If the service has stopped {#if-the-service-has-stopped}

Record the server host, `MACHBASE_HOME`, port, and time of failure. If the host runs several instances, check that your environment variables and administration commands refer to the same home directory. Start with [startup and connection failures](/dbms/troubleshooting/server-connection/) or [how to collect diagnostic information](/dbms/troubleshooting/troubleshooting/).

{{< callout type="warning" >}}
If the server fails to start, keep the database and its internal files intact. Do not reinitialize the database. If a restore failed, also disable automatic startup for that installation and check the [restore target and logs](/dbms/troubleshooting/recovery-backup/#restore-failed).
{{< /callout >}}

## Check storage before deleting data {#check-storage-before-deleting-data}

| Question | How to check |
|---|---|
| Is there enough free space on the file system? | [DBS path and file system in use](/dbms/operations/admin/diagnosis-observability/#capacity-disk) |
| Can I still run queries under Express? | [Most recent license check](/dbms/troubleshooting/express-3038/) |
| Which records can I remove? | [Backup verification](/dbms/operations/admin/backup-restore-mount/#recovery-validation-checklist) and [retention periods](/dbms/operations/admin/policy-data-retention/) |

<a id="dfe--copy"></a>

### Temporary space for file operations {#temporary-space-for-file-operations}

{{< dbms_since "v9.0.0" >}}

`READ_REMOTE_MAX_SPOOL_BYTES` limits how much temporary space one statement can use at a time. The default is 1,000,000,000,000 bytes. The limit covers remote READ input, NPY, NPZ, and HDF5 working files, and HTTPS output under `DBS_PATH`. Check free space on the file system that will hold backups or exported files separately.

[Export privileges and operations](/dbms/files/export/operations/) · [COPY TO FILE](/dbms/sql/syntax/copy-syntax/#copy-to)
