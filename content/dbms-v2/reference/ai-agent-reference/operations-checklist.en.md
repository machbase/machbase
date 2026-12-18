---
type: dbms-v2
title: "Checklist before operational changes"
weight: 100
toc: true
original: /dbms/reference/ai-agent-reference/operations-checklist/
description: "Keep read-only diagnosis, changes to the system, and checks after execution separate."
nextstep: reference/ai-agent-reference/error-resolution-map
---

{{< dbms_since >}}

> The server started after I restored a backup. Which values should I check before reconnecting the application to confirm that the restore succeeded?

Verify the server’s running state and the restored data separately. In the [restore exercise](/dbms-v2/cookbook/check-restore/), the expected row count and sum for the same sensor table depend on the type of backup.

## Start with read-only checks {#start-with-read-only-checks}

1. Record when the symptom began, the full error and the services, hosts and nodes affected.
2. Follow [Installation checks](/dbms-v2/operations/install/validation-checklist/) to compare the `machadmin -e` output for the installation home, the SQL connection address and the actual database.
3. Check the [system catalog](/dbms-v2/reference/system-catalog/) and server log for current status. If queries are blocked, start with records available without SQL, as in [Express storage diagnostics](/dbms-v2/troubleshooting/express-3038/).
4. Record any differences between expected and observed state. Decide whether anything still needs to change.

## Example of checking a restore {#example-of-checking-a-restore}

In the preceding exercise, complete the restore in a **separate installation home** and connect to the restored server’s port. If you stay connected to the original service port, you will read the original data again.

| Backup used | Installation | Expected result in the exercise |
|---|---|---|
| Time-range image for January only | `sensor_tag` | 2 rows, measurement sum of 21 |
| Full backup and subsequent incremental image | `sensor_tag` | 4 rows, measurement sum of 46 |
| Same full and incremental restore | `ZZ_J` | 3 rows in total, `COUNT(j)` returns 2. Only the SQL NULL for ID 1 is excluded from the count. |

The time-range image may lack `ZZ_J`, which was created later. If the results differ, first compare the **backup point in time and path**, command exit status, connected server and table owner. Use [read-only MOUNT](/dbms-v2/reference/system-catalog/vstorage-mount/) to inspect the image. To check whether you can recover the service, complete the [restore procedure in a separate environment](/dbms-v2/operations/admin/backup-restore-mount/#backup-practice).

## When a change is necessary {#when-a-change-is-necessary}

If the user requested diagnosis only, report the current state and what still needs checking. Before proceeding with changes, assess the impact so that you can answer the following questions.

| Task | Check before execution | Verify after execution |
|---|---|---|
| [Server restart](/dbms-v2/operations/admin/) | Installation home, outage window and how collectors reconnect | Did the application reconnect to the same database, and are new rows visible? |
| End a session | Target session, active requests and uncommitted changes | Did only the intended operation end? Which changes in progress took effect? |
| [Retention period changes and deletion](/dbms-v2/operations/admin/policy-data-retention/) | Oldest required raw data, deletion cutoff and recovery copy | Remaining data range and the next scheduled retention run |
| [Configuration change](/dbms-v2/reference/configuration/) | Previous value, when the change takes effect and how to revert | Effective value on the running server and any change in symptoms |
| Restore a backup | Target installation home, full and incremental backup chain, and acceptable downtime | Row counts and sums for representative tables and query results from the application |
| [Cluster node changes](/dbms-v2/operations/admin/cluster/) | Node roles, replication status in the same group and the affected scope | Overall state reported by the Coordinator and results of a real query through the Broker |

Confirm that the target matches the requested and approved scope, then proceed one step at a time. For operations such as deleting raw data, reverting a setting cannot bring the rows back. Verify the recovery copy and its coverage first. Follow the [operating procedures](/dbms-v2/operations/admin/) for individual commands.
