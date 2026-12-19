---
type: dbms
title: "Manage Cluster nodes and restore service"
weight: 90
toc: true
description: "Identify which connections and data a failed node affects. Check replication and the queries your applications run."
aliases:
  - /dbms/operations-configuration-recovery/cluster/
  - /dbms-9.0/operations-configuration-recovery/cluster/
---

{{< dbms_since >}}

| Task | Check before proceeding |
|---|---|
| Some connections fail | Use [node diagnostics](/dbms/troubleshooting/cluster/) to identify the first affected node and scope of the incident |
| Replace a node while the service is running | Check spare capacity on the remaining nodes during [shutdown and restart](#node-start-cluster) |
| Add or remove nodes | Check [data migration and aliases](#node-cluster) and actual paths in the deployment configuration |
| Return a Warehouse to service | [Compare replication status with stored data](#recovery-state-status-warehouse) |
| Check retention jobs after failover | Compare the [next scheduled run on the executing Broker](#retention-schedule-cluster) |

Use the administration commands for your installed version and a tested procedure for configuration changes. Each node has a different role. Before restarting the whole cluster with one command, assess what stopping it will affect.

## Components {#components}

| Role | Check |
|------|------|
| Coordinator | Node configuration and status |
| Deployer | Package and node deployment |
| Broker | Client connections and query routing |
| Warehouse | Data storage and query processing |
| Lookup | Reference data service |

Design node counts and placement around availability, throughput, and failure domain requirements. Do not apply a fixed node count or hardware specification to every environment.

<a id="status-check-state-cluster"></a>

## Check status {#check-status}

Before and after a change, check the full node configuration from the Coordinator and each node's processes and resources. Use the installed tool's help for status strings and options.

```bash
machcoordinatoradmin --help
machclusterctl --help
```

- Are all expected nodes registered?
- Do node roles, hosts, ports, and groups match deployment records?
- Are the service and replication healthy, and do the isolated nodes (`scrap`) match expectations?
- Are CPU, memory, disk, or network resources unevenly used across nodes?
- Do actual connections and queries through the Broker succeed?

Check [machcoordinatoradmin options](/dbms/reference/command-line-tools/machcoordinatoradmin/) and [machclusterctl status](/dbms/reference/command-line-tools/machclusterctl/#status) for commands that match your installation.

<a id="machclusterctl-connect-export"></a>

<a id="connect-and-export-configuration-ref"></a>

## Connect and export configuration {#connect-and-export-configuration}

When using `machclusterctl connect`, specify the Broker and native port, then check `CURRENT_DATABASE()` and run a sample query. Configuration exports may include host names, ports, paths, and operational details. Restrict access and compare changes with the existing file before applying them. A configuration export holds node settings. Prepare a separate [data backup](/dbms/operations/admin/backup-restore-mount/) for recovery.

<a id="node-start-cluster"></a>

<a id="start-and-stop-nodes-ref"></a>

<a id="start-and-stop-nodes-ref-2"></a>

## Start and stop nodes {#start-and-stop-nodes}

Check the following before you start or stop a node.

1. Target node name, alias, host, and role.
2. Client connections and active queries and Appenders.
3. Warehouse group redundancy and data state.
4. Remaining capacity while the node is stopped.
5. Startup and shutdown order and rollback steps.
6. Acceptance criteria after maintenance.

Use a forced shutdown only after normal shutdown repeatedly fails and you have assessed its data and recovery impact. Do not immediately kill a process on a timeout.

<a id="machclusterctl-start-stop-destroy"></a>

## Control the entire Cluster and use destroy {#control-the-entire-cluster-and-use-destroy}

For full startup and shutdown, check the dependency order of Coordinator, Deployer, Broker, Warehouse, and Lookup in the runbook for the current release. `destroy` is destructive and may remove node configuration and data.

- Check the host, port, and alias against the target cluster’s deployment configuration
- Verify a recent backup and a successful restore.
- Obtain service owner approval and block clients.
- Check the deletion scope, including external `DBS_PATH` locations.
- Identify changes that cannot be rolled back.
- After execution, check each host for remaining processes and paths.

Do not use `destroy` for routine state recovery.

<a id="node-cluster"></a>

<a id="add-and-remove-nodes-ref"></a>

<a id="add-and-remove-nodes-ref-2"></a>

## Add and remove nodes {#add-and-remove-nodes}

Before adding a node, check its package, version, ports, paths, file system, and network. Before removing one, confirm redundancy, migration completion, and references from aliases, groups, and monitoring. Removal can delete the installation directory and data paths. Check the command help and verify the exact scope in a separate environment.

<a id="state-alter-status-cluster"></a>

## Change state {#change-state}

Disabling a Broker, making a Warehouse group read-only, and scrapping a node serve different purposes. Do not change state arbitrarily to hide a failing node.

| Purpose | Check first |
|------|-----------|
| Block new connections | Broker draining and existing connections |
| Stop writes | Warehouse group and active Append operations |
| Isolate a node | Evidence of replication problems or data corruption |
| Return to service | Health, data synchronization, and sample queries |

<a id="recovery-state-status-warehouse"></a>

## Recover a Warehouse {#recover-a-warehouse}

1. Preserve the failure time and first error.
2. Check processes, disks, network, and replication state.
3. Assess redundancy on remaining nodes and the service impact.
4. Choose a supported way to recover the node by restarting, reattaching or rebuilding it.
5. Monitor progress and errors.
6. After recovery, compare row counts, time ranges, and query results across nodes.

Do not force the node back to normal before checking data integrity. Pick two sensors that were reporting normally before the failure. Compare row counts, latest observation times, and representative readings for the same interval. Route traffic back only after you verify the same results through the Broker that clients use.

<a id="limitations-cluster"></a>

## Constraints and checklist {#constraints-and-checklist}

For edition-specific support for SQL, ROLLUP, backups, and ALTER SYSTEM, see [Support Scope](/dbms/reference/support-scope-constraints/).

- Are all node and client SDK releases compatible?
- Are permitted reads and writes during maintenance defined?
- Have backup, restore, and node recovery drills been completed?
- Did you compare host names, ports, and paths against deployment records? For production changes, have a second operator check them as well.
- Do monitoring and alerts reflect the new node configuration?
- Did you verify Broker connections, queries, Append, and metadata after the change?

<a id="retention-schedule-cluster"></a>

## Retention start time and failover {#retention-start-time-and-failover}

{{< dbms_since "v9.0.0" >}}

With START AT in DBMS 9.0, the Broker handling the initial request determines and distributes the absolute start time. Other nodes do not decide separately whether to start today or tomorrow. Use the same supported version on all nodes. Do not mix the new scheduling metadata with older nodes.

Each Broker that executes a job maintains its own NEXT_RUN_TIME after completion. A common initial start does not synchronize completion or the next scheduled time across all Brokers. Check `V$RETENTION_JOB` on the executing Broker and compare the target data.

A run whose completion was not confirmed before Broker failover may repeat. This can also happen if a failure occurs between DELETE and saving the next scheduled time. Do not assume exactly-once execution. The job returns to the next future slot on its original schedule without replaying all missed runs.

[Initial start, scheduling, and restart rules](/dbms/operations/admin/policy-data-retention/#retention-restart)

## When cancellation cannot reach the server {#when-cancellation-cannot-reach-the-server}

{{< dbms_since "v9.0.0" >}}

Cancellation needs a separate TCP connection. Check MAX_SESSION_COUNT capacity and routing to the original Broker in Cluster. When the server detects disconnection, it cancels the running or lock-waiting statement.

[Cancellation](/dbms/connect/concepts-common/#cancel90)
