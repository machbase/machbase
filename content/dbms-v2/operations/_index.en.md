---
type: dbms-v2
title: "Operations and deployment"
weight: 140
toc: true
description: "Find procedures for preparing a deployment, running a production system, and responding to incidents."
---

{{< v2-photo "server" "When you manage several servers, record each host name and its actual data path to distinguish backup sources from restore targets." >}}

## Where to start at each stage {#where-to-start-at-each-stage}

{{< v2-cards >}}
operations/install|Install or upgrade|Install Standard or Cluster Edition, test connections, and plan upgrades
operations/license|Check Express storage usage|Compare usage with the 48, 64, and 80 GiB thresholds and restore query access
operations/admin|Manage servers and databases|Check startup, logs, settings, and retention periods
operations/security|Accounts and privileges|Review user privileges, file access, and authentication keys
operations/admin/backup-restore-mount|Backup and restore|Choose what to back up, restore in a separate installation, and compare against the source
operations/tuning|Separate write and query load|Select a time range and review the execution plan and memory budget
{{< /v2-cards >}}

## If a service fails {#if-a-service-fails}

| Symptom | What to check first |
|---|---|
| SQL queries fail | [Startup and connectivity](/dbms-v2/troubleshooting/server-connection/) → [Express query restrictions](/dbms-v2/troubleshooting/express-3038/) |
| Fewer rows loaded than expected | [Input method and errors](/dbms-v2/troubleshooting/item/) → [Last load result](/dbms-v2/reference/system-catalog/virtual-table-full/#insert-errors) |
| Only queries are slow | [Execution plan](/dbms-v2/operations/tuning/performance-query-tuning/) → [Cache status](/dbms-v2/operations/tuning/cache-tuning-memory/) |
| Restored tables are missing | [Review the restore procedure](/dbms-v2/troubleshooting/recovery-backup/) → [Verify restored data](/dbms-v2/cookbook/check-restore/) |

When [operating a cluster](/dbms-v2/operations/admin/cluster/), check the nodes that actually process requests and the state of replication as well as the management nodes.
