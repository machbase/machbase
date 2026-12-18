---
type: dbms-v2
title: "machcoordinatoradmin"
description: "Check the Coordinator process and the cluster as a whole separately, and select the right command for each role."
nextstep: operations/admin/cluster
weight: 80
toc: true
original: /dbms/reference/command-line-tools/machcoordinatoradmin/
---

{{< dbms_since >}}

This Cluster Edition tool runs from the Coordinator installation home. Use a separate shell and environment variables for each role even when several roles share a host.

## Start with a status check {#start-with-a-status-check}

This example uses the Coordinator home from the [cluster installation example](/dbms-v2/operations/install/cluster-edition/#manual-machcoordinatoradmin). Replace the path in the first command with the one for your installation.

```bash
export MACHBASE_COORDINATOR_HOME=/home/machbase/coordinator
"$MACHBASE_COORDINATOR_HOME/bin/machcoordinatoradmin" -e
```

| Installation | Option | Reading the result |
|---|---|---|
| Local Coordinator | `-e` | Check the local process state and PID. |
| All nodes | `--cluster-status` | Compare registered nodes with the expected state for each role. |
| Detailed status including Deployers | `--cluster-status-full --verbose` | Check desired state, actual state and replication paths. |
| Individual node | `--list-node=node` | Check the target node’s address and installation home. |
| Registered packages | `--list-package` | Verify the name of the package the target node will use. |

Even if `-e` succeeds, follow the [installation checks](/dbms-v2/operations/install/validation-checklist/#cluster) to verify SQL through a Broker and replication on the Warehouses separately. Before changing node state, identify the current cluster and review the impact of maintenance and the recovery procedure.

## Options {#options}

```bash
machcoordinatoradmin -h
```

### Basic administration {#basic-administration}

| Option | Description |
|------|------|
| `-u`, `--startup` | Start the Coordinator process |
| `-s`, `--shutdown` | Shut down the Coordinator process gracefully |
| `-k`, `--kill` | Force the Coordinator process to stop |
| `-c`, `--createdb` | Create Coordinator metadata |
| `-d`, `--destroydb` | Delete Coordinator metadata and package files |
| `-e`, `--check` | Check whether the Coordinator process is running |
| `-i`, `--silent` | Run without a banner |
| `--home-path=path` | Set the Machbase home path |

### Configuration queries {#configuration-queries}

| Option | Description |
|------|------|
| `--configuration[=name]` | Display configuration keys and values, optionally for one key |
| `--configure[=name]` | Display all system properties or a specified property. |

### Cluster state control {#cluster-state-control}

| Option | Description |
|------|------|
| `--activate` | Change cluster state to Service |
| `--deactivate` | Change cluster state to Deactivate |
| `--cluster-status` | Display a summary of each cluster node's status |
| `--cluster-status-full` | Display detailed status for each cluster node |
| `--cluster-node` | Display cluster information |
| `--verbose` | Include Deployer status in status output |

### Package management {#package-management}

| Option | Description |
|------|------|
| `--list-package[=package]` | List registered packages, optionally for one package |
| `--add-package=package` | Add a package |
| `--remove-package=package` | Remove a package |

### Node management {#node-management}

| Option | Description |
|------|------|
| `--list-node[=node]` | List node information |
| `--add-node=node` | Add a node |
| `--remove-node=node` | Remove a node |
| `--attach-node=node` | Attach an existing node to cluster metadata |
| `--detach-node=node` | Detach a node from cluster metadata |
| `--upgrade-node=node` | Upgrade a node |
| `--startup-node=node` | Start a specific node |
| `--shutdown-node=node` | Shut down a specific node gracefully |
| `--kill-node=node` | Force a specific node to stop |

### Lookup node management {#lookup-node-management}

| Option | Description |
|------|------|
| `--startup-lookup` | Start Lookup nodes |
| `--shutdown-lookup` | Stop Lookup nodes |
| `--set-lookup-master=node` | Set the Lookup master node |

### Warehouse group and state management {#warehouse-group-and-state-management}

| Option | Description |
|------|------|
| `--set-group-state=[normal\|readonly]` | Change a Warehouse group's state |
| `--set-warehouse-state=[normal\|scrapped]` | Change the state of the Warehouse specified by `--node` |
| `--force-restore-warehouse=node` | Force recovery of a scrapped Warehouse |

### Broker management {#broker-management}

| Option | Description |
|------|------|
| `--deactivate-broker=node` | Set the specified node to inactive |
| `--activate-broker=node` | Set the specified node to normal |

### Snapshot management {#snapshot-management}

| Option | Description |
|------|------|
| `--snapshot-interval=sec` | Set the snapshot interval in seconds |
| `--exec-snapshot` | Run a snapshot immediately (requires `--group`) |
| `--snapshot-recover=node` | Recover the specified node from a snapshot |
| `--exec-sync=node` | Synchronize the specified node |
| `--snapshot-clean` | Clean up snapshots |

### Monitoring host resources {#monitoring-host-resources}

| Option | Description |
|------|------|
| `--get-host-resource` | Display host resource information for each node |
| `--host-resource-enable` | Start collecting host resource information |
| `--host-resource-disable` | Stop collecting host resource information |

### Additional options for use with other options {#additional-options-for-use-with-other-options}

| Additional Option | Required Option | Description |
|----------|----------|------|
| `--file-name=filename` | `--add-package` | Package filename |
| `--port-no=portno` | `--add-node`, `--attach-node` | Service port |
| `--http-admin-port=portno` | Coordinator/Deployer `--add-node`, `--attach-node` | Administration REST port |
| `--deployer=node` | `--add-node` | Deployer node name |
| `--package-name=name` | `--add-node`, `--upgrade-node` | Installation source package name |
| `--home-path=path` | `--add-node`, `--attach-node` | Node installation path |
| `--node-type=type` | `--add-node`, `--attach-node` | For data nodes, use `broker`, `warehouse` or `lookup`. For management nodes, see the registration steps in the installation example. |
| `--lookup-type=[master\|slave\|monitor]` | `--add-node`, `--attach-node` | Lookup node type |
| `--node=node` | `--set-warehouse-state` | Node whose state to change |
| `--alias=alias` | `--add-node`, `--attach-node` | Node alias |
| `--dbs-path=path` | `--add-node` (Broker/Warehouse) | Database file path |
| `--group=groupname` | `--add-node`, `--attach-node`, `--set-group-state`, `--exec-snapshot` | Node group name |
| `--replication=host:port` | `--add-node`, `--attach-node` | Replication manager host:port for the Warehouse itself |
| `--no-replicate` | Register a new Warehouse node | Register without replicating data from existing nodes. Avoid this option when replacing a replica in an existing group unless your recovery procedure requires it. |
| `--primary=host:port` | `-u`, `--startup` | Set the Primary for a Secondary Coordinator |
| `--host=host` | `--get-host-resource` | Select a specific host |
| `--metric=[cpu\|memory\|disk\|network]` | `--get-host-resource` | Metric to display |

## Examples {#examples}

The following commands are independent. Inspect the query results and select only the operation you need. Your shell’s `PATH` must include the target Coordinator’s `bin` directory.

### Check job status {#check-job-status}

```bash
machcoordinatoradmin -e
```

### Checking Cluster status {#checking-cluster-status}

```bash
machcoordinatoradmin --cluster-status
machcoordinatoradmin --cluster-status-full
```

### Activating/deactivating the Cluster {#activating-deactivating-the-cluster}

Use `machcoordinatoradmin --activate` to activate the service and `machcoordinatoradmin --deactivate` to deactivate it. These commands have opposite effects. Check service status and the impact on clients before and after either command.

### Adding a Warehouse node {#adding-a-warehouse-node}

This example uses host `192.168.0.32`. Substitute your actual IP address, group, Deployer, package and directories. Creating a group for the first time and adding a node to an existing replication group have different requirements. First compare the node registration and replication settings with the [manual deployment example](/dbms-v2/operations/install/cluster-edition/#manual-machcoordinatoradmin-lookup-broker-warehouse). Check the data path before registering the node.

```bash
machcoordinatoradmin \
  --add-node=192.168.0.32:5401 \
  --node-type=warehouse \
  --deployer=192.168.0.32:5201 \
  --package-name=machbase \
  --home-path=/home/machbase/warehouse_a1 \
  --port-no=5400 \
  --replication=192.168.0.32:5402 \
  --group=Group1 \
  --alias=warehouse-a1 \
  --dbs-path=/data/machbase/warehouse_a1_dbs
```

### Listing nodes {#listing-nodes}

```bash
machcoordinatoradmin --list-node
machcoordinatoradmin --list-node=192.168.0.32:5401
```

### Setting a Warehouse group to read-only {#setting-a-warehouse-group-to-read-only}

This command restricts writes to the group. Review the ingestion clients’ retry policies first.

```bash
machcoordinatoradmin --set-group-state=readonly --group=Group1
```

Verify the result and confirm that the work is complete. Then follow your operating procedure to restore service with `--set-group-state=normal --group=Group1`.

### Querying configuration {#querying-configuration}

```bash
machcoordinatoradmin --configuration
machcoordinatoradmin --configuration=decision
```

### Monitoring host resources {#monitoring-host-resources-2}

If collection is already enabled, query only the metrics you need and leave the state unchanged. To start collection, use `machcoordinatoradmin --host-resource-enable`.

```bash
machcoordinatoradmin --get-host-resource
machcoordinatoradmin --get-host-resource --metric=cpu
machcoordinatoradmin --get-host-resource --host=192.168.0.33
```

Use `machcoordinatoradmin --host-resource-disable` to stop collection only if you enabled it temporarily for this task.
