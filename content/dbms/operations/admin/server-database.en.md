---
type: dbms
title: "Start and stop the server and check the license"
weight: 10
toc: true
description: "For a temporary shutdown, stop the server process. Creating or dropping a physical database also affects the data you keep."
aliases:
  - /dbms/operations-configuration-recovery/server-database/
  - /dbms-9.0/operations-configuration-recovery/server-database/
---

[First backup](/dbms/backup/first/) · [Scope selection](/dbms/backup/scope/) · [Schedules](/dbms/backup/policy/)

{{< dbms_since >}}

| Task | Command or feature | Precautions |
|---|---|---|
| Check the current server | `machadmin -e` | Verify both process status and actual client access |
| Start or stop the service | `machadmin -u`, `machadmin -s` | Use with an existing database |
| Create a physical database | `machadmin -c` | Only for the initial setup of an empty installation |
| Separate logical databases | [CREATE DATABASE](/dbms/operations/admin/multi-database/) | Create in the current instance on Standard Edition 8.7.0 or later |
| Physical restore | [machadmin -r](/dbms/operations/admin/backup-restore-mount/#offline-restore) | Use a separate restore home with the server stopped and no physical database present |

<a id="check-the-main-options-ref"></a>

## Check the main options {#check-the-main-options}

```bash
"$MACHBASE_HOME/bin/machadmin" -h
```

Use the help for the installed release to check options and their effects.

<a id="start-server"></a>

<a id="start-and-stop-the-server-ref"></a>

## Start and stop the server {#start-and-stop-the-server}

You can safely run the status check.

```bash
"$MACHBASE_HOME/bin/machadmin" -e
```

Check the PID in the status output. If the connection fails, first see [startup and connection failures](/dbms/troubleshooting/server-connection/) before starting the server again. Avoid controlling the same process from both the service manager and the command line.

| When | Action | Success criteria |
|---|---|---|
| Before startup | Compare the home, database path, active ports, and current status | No path overlaps another instance |
| After startup | Connect to the same instance from the installation account and the application | The database and basic query results match expectations |
| Before shutdown | Stop new input and check sessions, buffers, and transactions | Record the outcome of pending changes and the last successful sequence number |
| After shutdown | Compare the administration tool’s status output with the shutdown logs | The log confirms normal shutdown and the target process has exited |

Check the following items as well.

- Before startup, check the configuration, license, data paths, and free space.
- The default port is 5656. If you changed it, check the actual port in both the application and the administration tools.
- Before a normal shutdown, block new connections and ingestion, and check active transactions, backups, and Appenders.
- Use a forced shutdown only after normal shutdown repeatedly fails and you have assessed the recovery impact.
- Do not force a recovery mode arbitrarily. Check the error and documented recovery procedure.

Command output can vary by release. Do not make automation depend on a complete success message. Check both the process exit code and an actual connection.

<a id="create-delete-database"></a>

<a id="physical-instance-database"></a>

## Physical instance database {#physical-instance-database-2}

`machadmin -c` and `machadmin -d` create and delete physical instance data in `DBS_PATH`. For logical databases, use the SQL described in [Multiple Databases](/dbms/operations/admin/multi-database/).

Deleting or initializing a physical database is destructive and can lose all instance data. Do not delete and recreate a database to resolve a server startup error. Diagnose the error first, then choose a recovery method that preserves the existing data.

Before running the command, check the following.

1. The absolute paths of the target `MACHBASE_HOME` and `DBS_PATH`.
2. That the service and processes have fully stopped.
3. A recent backup and a verified restore in an isolated environment.
4. The configuration, licenses, and logs to preserve.
5. Whether rollback is possible and the expected recovery time.
6. Recheck the instance and paths against the change record. For production, have another operator verify them as well.

Do not manually create, move, or delete internal files or metadata in the data directory.

<a id="license"></a>

<a id="install-and-verify-a-license-ref"></a>

## Install and verify a license {#install-and-verify-a-license}

Treat license files as secrets. Do not copy their contents or actual keys into documentation, support requests, or logs.

| State | Method |
|------|------|
| Install with the server stopped | [machadmin license options](/dbms/reference/command-line-tools/machadmin/#manage-licenses) for your installation |
| Install with the server running | `ALTER SYSTEM INSTALL LICENSE` |
| Verify installation | `machadmin` license information and `V$LICENSE_INFO` |

If [Express storage limits](/dbms/troubleshooting/express-3038/) block new SELECT requests, you cannot read `V$LICENSE_INFO` either. Check server logs before restarting the service.

```sql
SELECT *
FROM V$LICENSE_INFO;
```

Check the target instance, edition, validity period, and file permissions before installation. For online installation the server process must be able to read the path. After renewal, test a new connection and the required edition features. Store the original license file according to policy. See [license management](/dbms/operations/license/) for resource settings when switching editions.

## Information needed to diagnose failures {#information-needed-to-diagnose-failures}

- `machadmin -e` output and exit code
- Release, edition, and `MACHBASE_HOME`
- Actual configuration and data paths
- Server startup and shutdown times
- Server logs around the first error
- File system free space and permissions
- Recent configuration, license, or storage changes

Do not delete the physical database or start with an initialization-based recovery merely because the server will not start. Preserve backups while diagnosing the cause.
