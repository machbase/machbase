---
type: dbms
title: "Operations and deployment"
weight: 140
toc: true
description: "Find procedures for preparing a deployment, running a production system, and responding to incidents."
---

{{< dbms-photo "server" "When you manage several servers, record each host name and its actual data path to distinguish backup sources from restore targets." >}}

On a standalone server, [verify startup and connections](/dbms/operations/admin/server-database/)
and record [storage paths and settings](/dbms/operations/admin/configuration/).
After [backup and recovery](/dbms/operations/admin/backup-restore-mount/), [check the restored values](/dbms/cookbook/check-restore/).
Use [Neo operations](/neo/operations/) for collectors and TQL files running in Neo.

After changing an input path or rehearsing recovery, compare counts and aggregates for the same data.
A recorded 0 kW counts as a row. A missing minute contributes no row.

{{< sector-links "verify" >}}

## Where to start at each stage {#where-to-start-at-each-stage}

{{< dbms-cards >}}
operations/install|Install or upgrade|Install Standard or Cluster Edition, test connections, and plan upgrades
operations/license|Check Express storage usage|Compare usage with the 48, 64, and 80 GiB thresholds and restore query access
operations/admin|Manage servers and databases|Check startup, logs, settings, and retention periods
operations/security|Accounts and privileges|Review user privileges, file access, and authentication keys
operations/admin/backup-restore-mount|Backup and restore|Choose what to back up, restore in a separate installation, and compare against the source
operations/tuning|Separate write and query load|Select a time range and review the execution plan and memory budget
{{< /dbms-cards >}}

## If a service fails {#if-a-service-fails}

| Symptom | What to check first |
|---|---|
| SQL queries fail | [Startup and connectivity](/dbms/troubleshooting/server-connection/) → [Express query restrictions](/dbms/troubleshooting/express-3038/) |
| Fewer rows loaded than expected | [Input method and errors](/dbms/troubleshooting/item/) → [Last load result](/dbms/reference/system-catalog/virtual-table-full/#insert-errors) |
| Only queries are slow | [Execution plan](/dbms/operations/tuning/performance-query-tuning/) → [Cache status](/dbms/operations/tuning/cache-tuning-memory/) |
| Restored tables are missing | [Review the restore procedure](/dbms/troubleshooting/recovery-backup/) → [Verify restored data](/dbms/cookbook/check-restore/) |

When [operating a cluster](/dbms/operations/admin/cluster/), check the nodes that actually process requests and the state of replication as well as the management nodes.
