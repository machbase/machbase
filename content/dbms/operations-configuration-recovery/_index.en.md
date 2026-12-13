---
type: docs
title: '17. Operations, Configuration, and Recovery'
weight: 170
toc: true
aliases:
  - /dbms-8.9/operations-configuration-recovery/
---

{{< dbms_since >}}

This chapter covers starting and stopping Machbase servers, configuration changes, observability,
backup and restore, and Cluster operations. Establish routine procedures first, then perform
changes and recovery according to a plan.

## Chapter contents

| Order | Section | Content |
|-----:|------|------|
| 17.1 | [Server and Database Operations](./server-database/) | Server startup and shutdown, database creation and deletion, licenses |
| 17.2 | [Multiple Databases](./multi-database/) | Logical databases, privileges, backup and restore, client integration |
| 17.3 | [Configuration Management](./configuration/) | Configuration files, memory, network, storage, time zones |
| 17.4 | [ALTER SYSTEM Operations](./alter-system/) | Runtime configuration changes and system control |
| 17.5 | [Data Retention Policies](./policy-data-retention/) | Create, attach, inspect, and detach retention policies |
| 17.6 | [Observability and Diagnostics](./diagnosis-observability/) | System views, logs, sessions, capacity, and signs of failure |
| 17.7 | [Schema Change Checklist](./checklist-schema-alter/) | Impact analysis and validation before and after DDL |
| 17.8 | [Backup, Restore, and Mount](./backup-restore-mount/) | Online backup, offline restore, read-only mounts |
| 17.9 | [Cluster Operations](./cluster/) | Topology, adding and removing nodes, state management |

For routine checks, use [Server and Database Operations](./server-database/),
[Configuration Management](./configuration/), and
[Observability and Diagnostics](./diagnosis-observability/).
Before introducing multiple databases, read [Multiple Databases](./multi-database/). For schema or
configuration changes, use [ALTER SYSTEM Operations](./alter-system/) and the
[Schema Change Checklist](./checklist-schema-alter/). For failure recovery and backup validation,
see [Backup, Restore, and Mount](./backup-restore-mount/).

## DFE · COPY

{{< dbms_since "v8.9.0" >}}

READ_REMOTE_MAX_SPOOL_BYTES limits concurrent temporary storage per statement (default 1,000,000,000,000 bytes). Add together remote READ inputs, NPY/NPZ/HDF5 work files and HTTPS output under DBS_PATH. Check free space on the destination filesystem too.

[13.11 Privileges and operations](/dbms/dfe/operations/) · [COPY TO FILE](/dbms/reference/sql/syntax/copy-syntax/)
