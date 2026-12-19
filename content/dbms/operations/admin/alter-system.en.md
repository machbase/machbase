---
type: dbms
title: "Control server operations with ALTER SYSTEM"
weight: 50
toc: true
description: "Identify what a command affects and decide how to verify the result immediately afterward."
aliases:
  - /dbms/operations-configuration-recovery/alter-system/
  - /dbms-9.0/operations-configuration-recovery/alter-system/
---

{{< dbms_since >}}

| Situation | Command to consider | What to verify afterward |
|---|---|---|
| Stop one query | [CANCEL SESSION](#kill-cancel-session) | The statement ended and the existing connection is reusable |
| Close one connection | [KILL SESSION](#kill-cancel-session) | The connection closed and pending changes have been checked |
| Disk usage statistics disagree | [CHECK DISK_USAGE](#check-disk-usage) | LOG file statistics in `V$STORAGE` |
| Prepare a file system snapshot | [FREEZE and UNFREEZE](#freeze-unfreeze) | Writes have resumed |
| Install a valid replacement license | [INSTALL LICENSE](#install-license) | Edition and resource limits in effect |
| Queries slow down only after clearing a cache | Effects of the [PVO](#flush-pvo-cache) and [page caches](#flush-page-cache) | Plan regeneration and disk reads |

Choose the command that fits your task. Do not run the whole list in sequence. For a change limited to the current connection, check which settings [ALTER SESSION](/dbms/sql/syntax/system-session-alter-syntax/#alter-session) supports.

## Common procedure {#common-procedure}

1. Verify the current server, database, and release.
2. Record relevant session, statement, backup, and checkpoint states.
3. Check whether other work may have to wait and how the change will affect disk I/O and memory.
4. Define the maintenance window and failure response.
5. Immediately afterward, check the result, relevant virtual tables, and logs.

## CHECKPOINT {#checkpoint}

```text
ALTER SYSTEM CHECKPOINT;
```

A checkpoint can increase storage I/O. Assess whether one is needed before backup or shutdown, and observe its effect on concurrent bulk ingestion and queries. Do not run it repeatedly just because the system is slow.

<a id="check-disk-usage"></a>

## CHECK DISK_USAGE {#check-disk_usage}

```text
ALTER SYSTEM CHECK DISK_USAGE;
```

If the LOG file statistics are inconsistent after a process failure or power outage, recalculate `V$STORAGE.DC_TABLE_FILE_SIZE`. Check the file system and mounts before running the command. Compare the new values with the logs afterward. Do not edit internal files.

This command does not immediately restore query access under Express. If `ERR-03038` mentions `DBS storage`, follow the [Express storage checks](/dbms/troubleshooting/express-3038/).

## INSTALL LICENSE {#install-license}

Choose either the file in the default location or an absolute path the server can read.

```text
ALTER SYSTEM INSTALL LICENSE;
ALTER SYSTEM INSTALL LICENSE = '/absolute/path/license.dat';
```

Check the origin of the license file, target instance, edition, and expiration date. Restrict access to the file and keep its contents out of documents and logs. After installation, verify the change in `V$LICENSE_INFO` and with a new connection. See the [license guide](/dbms/operations/license/) for when resource settings take effect after a change of edition.

<a id="kill-cancel-session"></a>

## KILL and CANCEL SESSION {#kill-and-cancel-session}

`session_id` is `V$SESSION.ID`. If you located the statement in `V$STMT`, check that `SESS_ID` matches it. The statement ID identifies a different object.

Use this command to stop the current statement and keep the connection open.

```text
ALTER SYSTEM CANCEL SESSION session_id;
```

Use this command only when the connection itself must be closed.

```text
ALTER SYSTEM KILL SESSION session_id;
```

First check the user, client IP, SQL, and state in `V$SESSION` and `V$STMT`. Consider `CANCEL` when first attempting to stop a running statement, and `KILL` when the connection itself must end. Check rollback effects and possible duplicates from transactions, Appenders, and application retries.

<a id="freeze-unfreeze"></a>

## FREEZE and UNFREEZE {#freeze-and-unfreeze}

```text
ALTER SYSTEM FREEZE;
ALTER SYSTEM UNFREEZE;
```

`FREEZE` suspends DML and `UNFREEZE` resumes it. Consider this procedure only for a file system snapshot whose requirements [online backup](/dbms/operations/admin/backup-restore-mount/) cannot meet. Decide in advance which reads and writes may continue, the maximum pause, and who will run `UNFREEZE` and verify recovery on every error path. Even if the snapshot fails, confirm that writes resume and check the outcome of delayed requests.

## FLUSH AGER {#flush-ager}

```text
ALTER SYSTEM FLUSH AGER;
```

Consider this command when investigating delayed reclamation of deleted space. First check retention policies, DELETE status, and available storage. Do not repeatedly force normal background work.

<a id="flush-pvo-cache"></a>

## FLUSH PVO_CACHE {#flush-pvo_cache}

```text
ALTER SYSTEM FLUSH PVO_CACHE;
```

Clearing cached execution plans causes subsequent queries to be parsed and optimized again. Use this command only to isolate schema or plan issues, and watch for temporary latency spikes in concurrent queries. Do not use cache flushing as a remedy for persistent performance problems.

<a id="flush-sys-stat"></a>

## FLUSH SYS_STAT {#flush-sys_stat}

```text
ALTER SYSTEM FLUSH SYS_STAT;
```

Save any required baselines before resetting cumulative statistics. Record the reset time in monitoring so rate calculations and failure analysis remain accurate.

<a id="flush-page-cache"></a>

## FLUSH PAGE_CACHE {#flush-page_cache}

```text
ALTER SYSTEM FLUSH PAGE_CACHE;
```

After you clear the page cache, subsequent queries may need to read data again. Compare performance before and after the [cache warms up](/dbms/operations/tuning/cache-tuning-memory/). Avoid repeated flushes during peak load.

## Privileges and auditing {#privileges-and-auditing}

Use an administrative account with only the required privileges. Audit the command, target, time, operator, reason, and result. Replace sample session IDs, paths, and configuration values with the intended production values.
