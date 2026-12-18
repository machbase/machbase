---
type: dbms-v2
title: "machclusterctl"
weight: 70
toc: true
original: /dbms/reference/command-line-tools/machclusterctl/
description: "Validate a Cluster deployment plan. After deployment, check node status and manage configuration or package changes."
nextstep: operations/install/cluster-edition
---

{{< dbms_since >}}

This page applies to Cluster Edition packages that include `machclusterctl`. For a first deployment, read the [cluster installation steps](/dbms-v2/operations/install/cluster-edition/#machclusterctl) before you begin. To inspect an existing cluster, **run `status` first**.

## Main commands {#main-commands}

| Task | Command | Check first |
|---|---|---|
| Check YAML syntax and port conflicts | [validate](#validate) | YAML file |
| Deploy to a new environment for the first time | [install](#install) | Empty installation paths, packages and SSH access |
| Change an existing cluster configuration | [apply](#apply) | Differences between the running cluster and the proposed configuration |
| Replace executables | [upgrade](#upgrade) | Supported upgrade path and target roles |
| Check running status by role | [status](#status) | Current Primary Coordinator home |
| Connect with SQL by node alias | [connect](#connect) | Broker or Warehouse alias and `machsql` |
| Inspect and collect logs | [monitor, collect trc](#trace) | Target alias or local output path |
| Start or stop all or selected nodes | [start](#start), [stop](#stop) | Node roles and effect on service |
| Save the running configuration as YAML | [export](#export) | Writable output path |
| Remove the cluster | [destroy](#destroy) | Full scope of deletion and backup for recovery |

## Usage {#usage}

```text
machclusterctl <command> [options]
```

We recommend running management commands on the Primary Coordinator host. Before deployment, update the paths and addresses in the YAML file to match your environment. After deployment, specify the Primary Coordinator installation home as shown below.

```bash
export MACHBASE_COORDINATOR_HOME=/home/machbase/coordinator
machclusterctl --help
```

## Command details {#command-details}

### status {#status}

```bash
machclusterctl status
```

If you manage several installation homes, target one explicitly with `machclusterctl status --coordinator /home/machbase/coordinator`. Check both [status by role](/dbms-v2/operations/install/cluster-edition/#machclusterctl-status-check-state) and [SQL and replication checks](/dbms-v2/operations/install/validation-checklist/#cluster).

### connect {#connect}

Specify the Broker **alias** registered in the example YAML. An IP address and port cannot replace the alias, and `connect` requires an alias.

```bash
machclusterctl connect broker-1
```

The underlying connection program is `machsql`. Use a Broker for ordinary SQL. Reserve direct Warehouse connections for administrative tasks such as replication diagnostics.

### monitor and collect trc {#trace}

```bash
machclusterctl monitor broker-1
```

The command above shows recent logs for the node. To follow new entries, use `machclusterctl monitor -f broker-1`. For `monitor`, `-f` follows live output. Use `--file` to specify the YAML path.

```bash
machclusterctl collect trc -o ./trc-output
```

Check write permissions and free space at the collection path first. Review logs for business data and connection details before sharing them.

### export {#export}

```bash
machclusterctl export -o cluster_backup.yaml
```

Save the current node and package configuration as YAML. Back up data files separately. `registered_path` is the current path of the copy held by the Coordinator. When reinstalling elsewhere, check the actual package’s `origin_path`, the target hosts and SSH settings.

### validate {#validate}

```bash
machclusterctl validate -f cluster.yaml
```

Success produces `Validation passed.`. The command checks YAML syntax, required values, duplicate aliases, configuration relationships and conflicting port declarations. Before installation, separately check port usage and directory access on the actual servers.

### install {#install}

Run this in a new, empty installation environment. Check remote access and the execution plan first.

```bash
machclusterctl install -f cluster.yaml --dry-run --verbose
```

Run `machclusterctl install -f cluster.yaml` only after confirming the target and that this is a planned new installation. Installation prepares and starts the nodes. When it finishes, check `status` without repeating `start`.

### apply {#apply}

Compare the YAML file with the running cluster configuration. Verify which nodes will be affected before adding or removing any.

```bash
machclusterctl apply -f cluster.yaml --dry-run
```

Apply the changes with `machclusterctl apply -f cluster.yaml`. Check [Cluster operations](/dbms-v2/operations/admin/cluster/) to see if you need to pause ingestion or move data.

### upgrade {#upgrade}

| Mode | Target | Important constraints |
|---|---|---|
| `--online` | Broker and Warehouse | Default mode. Node replacement can temporarily interrupt connections or leave the service read-only. |
| `--full-stop` | All roles, including Coordinator, Deployer and Lookup | Schedule a full outage and use the full package. |

Choose only one of the two options. These examples show how to inspect the execution plan.

```bash
machclusterctl upgrade -f cluster.yaml --online --dry-run
```

```bash
machclusterctl upgrade -f cluster.yaml --full-stop --dry-run
```

You cannot target only Brokers by appending a role name to `--online`. Check the [version compatibility and upgrade procedure](/dbms-v2/operations/install/upgrade/#cluster-edition) before applying changes.

### start {#start}

Restart a stopped cluster. A full start includes the management nodes, Lookup, Broker and Warehouse. Use `--node` or `--type` to start selected nodes.

```bash
machclusterctl start
```

If startup requires the node information from YAML, use `machclusterctl start -f cluster.yaml` in place of the command above. To target only Warehouse nodes, use `machclusterctl start --type warehouse`.

### stop {#stop}

The following command stops a single Broker. Check the other Brokers and the application’s reconnection path first.

```bash
machclusterctl stop --node broker-1
```

Omitting the node, as in `machclusterctl stop`, **stops the entire cluster**. After the operation, check the result with `status`.

### destroy {#destroy}

**This operation deletes installation files and data.** Use `stop` for a temporary shutdown. Before using `machclusterctl destroy -f cluster.yaml`, check the name of the environment to retire, the YAML file, the paths for every node and the backup. Without `-f`, `machclusterctl destroy` reads `cluster.yaml` in the current directory. Read the displayed cluster name and confirmation prompt. Cancel if you are unsure of the target.

## YAML configuration structure {#yaml-configuration-structure}

This condensed example uses the [three hosts from the installation exercise](/dbms-v2/operations/install/cluster-edition/#machclusterctl-cluster-yaml). Save it as `cluster.yaml` and run `validate` first. The IP addresses, paths and package filenames are examples. Deploy with the package for your edition.

```yaml
version: "1"
cluster:
  name: mc-prod
  hosts:
    node1: {address: machbase@192.168.1.10}
    node2: {address: machbase@192.168.1.11}
    node3: {address: machbase@192.168.1.12}
  package:
    name: machbase
    origin_path: /home/machbase/packages/machbase-cluster-8.7.0.official-LINUX-X86-64-release.tgz
  ssh:
    key_file: /home/machbase/.ssh/id_rsa
  defaults:
    coordinator: {home_path: /home/machbase/coordinator, cluster_link_port: 5101, http_admin_port: 5102}
    deployer: {home_path: /home/machbase/deployer, cluster_link_port: 5201, http_admin_port: 5202}
    lookup: {home_path: /home/machbase/lookup, cluster_link_port: 5301}
    broker: {home_path: /home/machbase/broker, cluster_link_port: 5401, service_port: 5656}
    warehouse: {home_path: /home/machbase/warehouse, cluster_link_port: 5501, service_port: 5500}
  coordinators:
    - {alias: coord-primary-1, host: node1, role: primary}
    - {alias: coord-secondary-1, host: node2, role: secondary}
  deployers:
    - {alias: deployer-1, host: node1}
    - {alias: deployer-2, host: node2}
    - {alias: deployer-3, host: node3}
  lookup:
    - {alias: lookup-master-1, host: node1, deployer: deployer-1, type: master}
    - {alias: lookup-monitor-1, host: node2, deployer: deployer-2, type: monitor}
  brokers:
    - alias: broker-1
      host: node1
      deployer: deployer-1
      dbs_path: /data/machbase/broker-1/dbs
    - {alias: broker-2, host: node2, deployer: deployer-2}
  warehouse_groups:
    - name: group1
      nodes:
        - alias: warehouse-group1-1
          host: node2
          deployer: deployer-2
          dbs_path: /data/machbase/warehouse-group1-1/dbs
        - alias: warehouse-group1-2
          host: node3
          deployer: deployer-3
          dbs_path: /data/machbase/warehouse-group1-2/dbs
```

Set role defaults under `defaults`. List actual nodes under `coordinators`, `deployers`, `lookup`, `brokers` and `warehouse_groups`. Using a singular default key such as `coordinator` for a node list produces a `field ... not found` error.

## Option {#option}

| Option | Scope |
|---|---|
| `-f`, `--file` | YAML path. For `monitor`, `-f` follows live logs. |
| `-s`, `--silent` | Reduce progress logging for supported commands. |
| `-v`, `--verbose` | Display detailed progress logs |
| `--dry-run` | Inspect the execution plan for installation, reconfiguration or upgrades. |
| `--yes` | Skip confirmation prompts. Use only in automation with a verified target and recovery procedure. |
| `--coordinator` | Specify the Primary Coordinator home to manage. |
| `--node` | Node alias for `start` or `stop` |
| `--type` | Role for `start` or `stop` |
| `-o`, `--output` | Output file for `export` |
| `-o`, `--output-dir` | Output directory for `collect trc` |
| `-h`, `--help` | Help |

## Examples {#examples}

For example, if you cannot connect after adding Broker 1, check its status before running `install` again.

```bash
machclusterctl status
machclusterctl monitor broker-1
```

If the node is healthy and the SQL port and access path are correct, connect with `machclusterctl connect broker-1`. If the problem persists, compare the first error and the state of each node using [Cluster troubleshooting](/dbms-v2/troubleshooting/cluster/).
