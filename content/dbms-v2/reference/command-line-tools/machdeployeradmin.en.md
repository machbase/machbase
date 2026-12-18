---
type: dbms-v2
title: "machdeployeradmin"
description: "Check Deployer status and metadata on a host running Cluster nodes."
nextstep: reference/command-line-tools/machcoordinatoradmin
weight: 90
toc: true
original: /dbms/reference/command-line-tools/machdeployeradmin/
---

{{< dbms_since >}}

This tool manages **the Deployer process on the local host** in Cluster Edition. Use the [Coordinator management tool](/dbms-v2/reference/command-line-tools/machcoordinatoradmin/) for general cluster control. Check local status first after installation or when the Coordinator cannot reach the Deployer.

## Which host should I use? {#which-host-should-i-use}

For example, if only the Deployer on a Broker host is unresponsive, perform these checks on that host.

1. Find the Deployer’s installation path and port for that host in the deployment records.
2. Open the Deployer management shell as the OS user who started the server.
3. Replace the installation home below with the actual path, then query the process status.

```bash
export MACHBASE_DEPLOYER_HOME=/home/machbase/deployer
export MACHBASE_HOME="$MACHBASE_DEPLOYER_HOME"
export PATH="$MACHBASE_HOME/bin:$PATH"
export LD_LIBRARY_PATH="$MACHBASE_HOME/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
machdeployeradmin -e
```

A PID means the process is running. If the Coordinator reports a different state, compare addresses, link ports, deployment records and the logs in `trc`. See [Cluster diagnostics](/dbms-v2/troubleshooting/cluster/).

## Options {#options}

```bash
machdeployeradmin -h
```

| Option | Description |
|------|------|
| `-u`, `--startup` | Start the Deployer process |
| `-s`, `--shutdown` | Shut down the Deployer process gracefully |
| `-k`, `--kill` | Force the Deployer process to stop |
| `-c`, `--createdb` | Create Deployer metadata |
| `-d`, `--destroydb` | Delete Deployer metadata |
| `-e`, `--check` | Check whether the Deployer process is running |
| `-i`, `--silent` | Run without a banner |

## Process management {#process-management}

Each command below performs a different operation. Once you know the current state, select one.

### Start {#start}

Start a Deployer that has already been initialized and is currently stopped.

```bash
machdeployeradmin -u
```

### Graceful shutdown {#graceful-shutdown}

If package deployment or a node change is in progress, check that it has finished first.

```bash
machdeployeradmin -s
```

### Forced stop {#forced-stop}

Use only when a graceful shutdown is impossible. Verify the target process and the impact on deployments in progress first.

```bash
machdeployeradmin -k
```

### Check job status {#check-job-status}

```bash
machdeployeradmin -e
```

Displays the PID if the process is running.

```
Machbase Deployer is running with pid(29373)!
```

## Metadata management {#metadata-management}

Create metadata only when manually installing a new Deployer in its own home.

```bash
machdeployeradmin -c
```

**`machdeployeradmin -d` deletes Deployer metadata.** Temporary communication or connection errors alone do not warrant reinitialization. Verify the installation home to retire and your recovery options before proceeding.

## Deployer responsibilities {#deployer-responsibilities}

The Deployer performs the following tasks under Coordinator instructions.

- Distribute and install Machbase packages on Broker, Warehouse, and Lookup nodes
- Create and manage node configuration files
- Forward node startup/shutdown instructions
- Support node upgrades

## Examples {#examples}

| Task | Order |
|---|---|
| New Deployer installation | Verify the dedicated home → confirm `-c` succeeded → `-u` → `-e` → register and check status at the Coordinator |
| Restart a stopped Deployer | Confirm the stopped state with `-e` → `-u` → `-e` → compare status at the Coordinator |
| Graceful shutdown | Check for ongoing tasks → `-s` → verify final state with `-e` |

Compare where to run Coordinator and Deployer commands in [Manual installation and registration](/dbms-v2/operations/install/cluster-edition/#manual-machcoordinatoradmin-coordinator-deployer).

## Notes {#notes}

Use `machcoordinatoradmin` for most cluster configuration and node management tasks. Use `machdeployeradmin` for direct intervention when communication with the Coordinator is unavailable or the Deployer itself has a problem.

For cluster management details, see [machcoordinatoradmin](/dbms-v2/reference/command-line-tools/machcoordinatoradmin/).
