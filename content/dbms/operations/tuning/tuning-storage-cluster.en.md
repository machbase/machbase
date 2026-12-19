---
type: dbms
title: "Storage latency and Cluster node load"
weight: 70
toc: true
description: "Compare readings from the same period to see whether delays affect the entire database, one storage device, or a specific Warehouse."
aliases:
  - /dbms/performance-tuning/tuning-storage-cluster/
  - /dbms-9.0/performance-tuning/tuning-storage-cluster/
---

{{< dbms_since >}}

If file loads and dashboards slow down together only in the early morning, line up the actual times of backups, checkpoints and automatic deletions. An overlap alone does not establish the cause. Compare an interval with no overlapping jobs using the same query range and ingestion volume.

| Symptom | Measurements to compare |
|---|---|
| Waits at the same time each day | Actual start and end of scheduled jobs and queue length on the same device |
| Ingestion lags in only one group | Ingestion volume by tag and key, and load differences across the relevant Warehouses and disks |
| Only some applications have slow remote connections | Round-trip latency between each application and the Broker, and batch size |
| New SELECT statements are rejected despite ample free space | Full text of error 3038 and [what Express counts as storage](/dbms/troubleshooting/express-3038/) |

<a id="tuning-storage-checkpoint"></a>

<a id="storage-and-checkpoints-ref"></a>

## Storage and checkpoints {#storage-and-checkpoints}

Compare these measurements over the same time interval.

- Ingestion rows/s and server processing response latency
- Query response time and read volume
- Per-device IOPS, throughput, queue depth, and latency
- Checkpoint start and end times and duration
- Changes in memory usage and swap
- Acceptable recovery time after a failure

The following example runs on Linux. The sysstat package includes `iostat`. Use `df` to identify the file systems that hold your data and backups, then compare the metrics for the corresponding devices.

```bash
iostat -x 1 5
df -h
```

Use the [Configuration reference](/dbms/reference/configuration/configuration/) to check the current checkpoint interval and I/O settings. Change one setting at a time. Record whether the change requires a restart and which value to restore if you roll it back.

## Paths and capacity {#paths-and-capacity}

- Check ownership and free space for data, backup, and export paths.
- Separate paths on the same physical device do not necessarily distribute I/O.
- Do not manually move data files while the server runs.
- Account for both the retention policy and growth in backup space. Even an [incremental backup](/dbms/operations/admin/backup-restore-mount/#backup-incremental-after) can contain a full snapshot of TRANSACTION storage.
- Check peak simultaneous usage, including [temporary space](/dbms/operations/admin/#dfe--copy) for remote files.
- Verify support and recovery procedures before changing file system or mount options.

Do not locate and delete internal partition tables to remove old data. Use public SQL and operational features, such as table-specific `DELETE ... BEFORE`, retention policies, and backup policies.

<a id="performance-considerations-cluster-edition"></a>

## Cluster measurements {#cluster-measurements}

Inspect client, Broker, Warehouse, and Coordinator metrics separately.

| Segment | Check |
|------|------|
| Client → Broker | Connections, round trips, batch size |
| Broker | Sessions, routing, CPU, network |
| Warehouse | Per-node ingestion, query, and disk imbalance |
| Inter-node communication | Bandwidth, packet loss, latency |
| Coordinator | Node state and disk-full policy |

If one node carries most of the load, check tag and key distribution, routing, Warehouse groups, and storage and network conditions on each node. If any node is unhealthy, start with [Cluster troubleshooting](/dbms/troubleshooting/cluster/). `TAG_PARTITION_COUNT` cannot redistribute load across cluster nodes.

<a id="configuration-change-principles-ref"></a>

## Configuration change principles {#configuration-change-principles}

- Check names, allowed ranges, and defaults in the installed version's configuration reference.
- Record the current baseline and target instead of choosing arbitrary recommended numbers.
- When increasing buffers, measure memory and tail latency as well as throughput.
- Before changing replication settings, compare recovery time in both normal and failure scenarios.
- Leave a gap between the disk use thresholds for stopping and resuming operations to prevent repeated switching near the limit.
- Check edition-specific exclusions in [Support Scope](/dbms/reference/support-scope-constraints/).

## Change checklist {#change-checklist}

1. Is there evidence of a bottleneck by node and segment?
2. Have you recorded current settings and their sources?
3. Have you measured normal and failure scenarios in a test environment?
4. Have you checked deployment order and restart requirements by node?
5. Do you have rollback values and procedures if results worsen?
6. Have you verified backup and recovery after the change?
