---
type: dbms-v2
title: "Install and deploy Cluster Edition"
description: "Assign roles and ports across three hosts, choose one deployment method, then check Broker connectivity and replication."
nextstep: operations/install/validation-checklist
weight: 30
toc: true
original: /dbms/installation-deployment-upgrade/cluster-edition/
---

{{< dbms_since >}}

**Applications connect to the Broker’s SQL port.** Check cluster installation and management on the Primary Coordinator, and inspect data and replication on the Warehouse. A host can run multiple roles, so record each role and port along with the server address.

{{< v2-path "SQL request and execution" "SQL client" "Connect to Broker" "Execute on Warehouse" "Broker returns results" >}}

## Choose a procedure for your environment {#choose-a-procedure-for-your-environment}

| Situation | Start here | Completion criteria |
|---|---|---|
| First-time setup | [Node roles and placement](#overview) | Choose a service account, ports, and installation home for each host |
| New installation with `machclusterctl` | [Automatic deployment with YAML](#machclusterctl) | Validate the configuration and review the plan before starting all nodes |
| Set up with individual administration tools | [Manual deployment](#manual-machcoordinatoradmin) | Register management nodes, packages, and data nodes in that order |
| Cluster already running | [Configuration changes](/dbms-v2/operations/admin/cluster/) or [upgrades](/dbms-v2/operations/install/upgrade/#cluster-edition) | Compare existing nodes against the change plan |
| Users can already connect | [Verify the installation](/dbms-v2/operations/install/validation-checklist/#cluster) | Check SQL and replication separately |

**Automatic and manual deployment are separate examples.** Once automatic deployment succeeds, skip the manual installation commands.

## Node roles {#node-roles}

| Node | Role |
|------|------|
| **Coordinator** | Manage cluster metadata and monitor node state |
| **Deployer** | Coordinate package deployment and node initialization |
| **Lookup** | Process reference data and related requests |
| **Broker** | Accept client SQL, parse it, and distribute queries |
| **Warehouse** | Store data and execute queries |

The [automatic deployment example](#machclusterctl-cluster-yaml) places two Coordinators, three Deployers, two Lookups (one master and one monitor), two Brokers, and two Warehouses on three hosts. Both Warehouses belong to one replication group. Choose the actual number and placement of nodes based on availability, throughput, and the capacity you need after a failure.

## Deployment methods {#deployment-methods}

| Method | Description | When to use it |
|------|------|------------|
| [machclusterctl](/dbms-v2/operations/install/cluster-edition/#machclusterctl) | Automatic deployment with cluster.yaml | Recommended starting point for new installations |
| [Manual deployment (machcoordinatoradmin)](/dbms-v2/operations/install/cluster-edition/#manual-machcoordinatoradmin) | Register and deploy nodes through Coordinator commands | When individual steps require direct control |

## Installation sequence {#installation-sequence}

1. Understand the [Cluster Configuration](/dbms-v2/operations/install/cluster-edition/#overview).
2. Complete the [environment setup](/dbms-v2/operations/install/cluster-edition/#preparation-environment-cluster-edition) for SSH keys, kernel parameters and NTP.
3. Prepare packages, paths, and the [License](/dbms-v2/operations/install/pre-install-preparation/#license) installation method.
4. Deploy, start, and verify licensing using the chosen method.
5. [Verify the installation](/dbms-v2/operations/install/validation-checklist/)

---

<a id="overview"></a>

## Cluster configuration overview {#cluster-configuration-overview}

Coordinator, Deployer, Lookup, Broker, and Warehouse have separate responsibilities. Understand their relationships before planning deployment.

### Node roles in detail {#node-roles-in-detail}

#### Coordinator {#coordinator}

The Coordinator manages metadata, node registration, and monitoring. Consider Primary/Secondary redundancy. Although management and running data-processing paths are separate, Coordinator failure alone does not establish whether all SQL will continue. Check other nodes and client impact and follow a tested recovery procedure.

- Configuration file `$MACHBASE_COORDINATOR_HOME/conf/machbase.conf`
- Management tool `machcoordinatoradmin`
- Main ports `CLUSTER_LINK_PORT_NO` and `HTTP_ADMIN_PORT`

The defaults are `CLUSTER_LINK_PORT_NO=3868` and `HTTP_ADMIN_PORT=5779`. To avoid port conflicts, this example explicitly sets the Coordinator link and administration ports to `5101` and `5102`.

#### Deployer {#deployer}

Deploys packages and coordinates node initialization under direction from the Coordinator. Run one per node host or use a dedicated deployment server.

- Management tool `machdeployeradmin`

#### Lookup {#lookup}

Lookup nodes process reference data. Their configured roles are `master`, `monitor`, or `slave`.

#### Broker {#broker}

Brokers accept and parse client SQL and distribute work to Warehouses. Ordinary applications connect to Broker addresses. Direct Warehouse connections are for management diagnostics, such as comparing replicas, and are separate from application connection paths. Redundant Brokers are recommended.

- Clients connect on port 5656 by default.

#### Warehouse {#warehouse}

Stores data and executes queries. Warehouses in the same group replicate data. For replication, place the two nodes of a group on separate hosts. `machclusterctl apply` accepts at most two nodes per group.

### Configuration illustration {#configuration-illustration}

The **automatic deployment plan** uses three hosts. Roles on the same IP address have separate installation homes.

| Host and IP address | Management roles | Data roles |
|---|---|---|
| node1 · 192.168.1.10 | Coordinator Primary, Deployer 1 | Lookup master, Broker 1 |
| node2 · 192.168.1.11 | Coordinator Secondary, Deployer 2 | Lookup monitor, Broker 2, Warehouse 1 |
| node3 · 192.168.1.12 | Deployer 3 | Warehouse 2 |

```text
SQL client
   ├─ Broker 1  192.168.1.10:5656
   └─ Broker 2  192.168.1.11:5656
                  ↓ Distribute queries
      group1   ┌ Warehouse 1  192.168.1.11
               └ Warehouse 2  192.168.1.12
                   Replication within the group
```

| Connection to check | Example port | Used by |
|---|---:|---|
| SQL service | 5656 | Application or `machsql` → Broker |
| Coordinator | 5101 / 5102 | Cluster link / HTTP administration |
| Deployer | 5201 / 5202 | Cluster link / HTTP administration |
| Lookup | 5301 | Cluster link |
| Broker | 5401 | Cluster link |
| Warehouse | 5500 / 5501 / 5502 | Service / cluster link / replication manager |

For example, use `192.168.1.11:5401` to register the Broker and `192.168.1.11:5656` to send SQL to it. `machclusterctl` calculates the replication manager port from the Warehouse’s own `service_port + 2`. In this example, `5500 + 2 = 5502`.

Additional groups distribute the data. Replicas in one group store the same data. Row counts can differ between groups.

### Edition comparison {#edition-comparison}

See [Standard and Cluster Differences](/dbms-v2/concepts/concepts-edition/).

---

<a id="preparation-environment-cluster-edition"></a>

## Prepare the Cluster environment {#prepare-the-cluster-environment}

Prepare the following on the relevant hosts before deployment.

### Create OS users {#create-os-users}

Create a dedicated service account on each host only if one does not already exist.

```bash
sudo useradd -m machbase --home-dir /home/machbase
sudo passwd machbase
```

### File descriptor limit {#file-descriptor-limit}

Check `ulimit -Sn` and `ulimit -Hn` as the service account on each node. The example uses `machbase`. Leave the limits unchanged if they already meet your needs.

```bash
sudo vi /etc/security/limits.conf
```

```
machbase  hard  nofile  65535
machbase  soft  nofile  65535
```

Check the result in a new login session as the server account. If a service manager starts the process, also check that service's file descriptor limit.

```bash
ulimit -Sn
# 65535
```

### SSH key authentication {#ssh-key-authentication}

For `machclusterctl`, verify SSH access to each node from the deployment server. The following example uses the second host. Keep any existing key intact and match its path to `key_file` in the YAML.

```bash
# Create an SSH key on the deployment host if it does not have one.
ssh-keygen -t rsa -b 4096

# Register the public key on each target host
ssh-copy-id machbase@192.168.1.11
```

After registration, check that you can connect without a password.

```bash
ssh machbase@192.168.1.11 'hostname'
```

### Network kernel parameters {#network-kernel-parameters}

These are tuning examples, not required values for every server. First measure current kernel settings, memory use, and network bottlenecks. Compare memory and latency as well as throughput after changes, and persist only changes that have been validated.

```bash
sudo sysctl -w net.core.rmem_default=33554432
sudo sysctl -w net.core.wmem_default=33554432
sudo sysctl -w net.core.rmem_max=268435456
sudo sysctl -w net.core.wmem_max=268435456
sudo sysctl -w 'net.ipv4.tcp_rmem=262144 33554432 268435456'
sudo sysctl -w 'net.ipv4.tcp_wmem=262144 33554432 268435456'
sudo sysctl -w 'net.ipv4.tcp_mem=8388608 8388608 8388608'
```

Persist only settings that proved effective in load tests.

### Time synchronization (NTP) {#time-synchronization-ntp}

Synchronize all node clocks with NTP or `chrony`.

```bash
# Example with chrony
sudo systemctl enable chronyd
sudo systemctl start chronyd
chronyc tracking
```

In an isolated environment without a time server, you can set the initial time manually. Replace the sample timestamp with the actual current time. Manual settings cannot continuously correct clock drift between nodes. Set up time synchronization before production use.

```bash
sudo date -s "2025-01-02 12:34:56"
```

### Reserve ports {#reserve-ports}

Reserve the ports used by Machbase on each host.

```bash
current=$(cat /proc/sys/net/ipv4/ip_local_reserved_ports)
ports=5101-5110,5201-5202,5301-5302,5401,5500-5503,5656
sudo sysctl -w net.ipv4.ip_local_reserved_ports="${current:+$current,}$ports"
```

Merge existing reservations rather than overwriting them. Adjust the ranges for the actual configuration, including cluster links, Coordinator/Deployer management, service ports, and Warehouse replication-manager ports.

---

<a id="machclusterctl"></a>

## Deploy with machclusterctl {#deploy-with-machclusterctl}

First check [tool options and target nodes](/dbms-v2/reference/command-line-tools/machclusterctl/).

`machclusterctl` deploys and manages the cluster from a single `cluster.yaml` file. It connects to the nodes over SSH and handles package distribution, initialization, startup, and shutdown together.

### Prerequisites {#prerequisites}

- Run commands on the host that will contain the Primary Coordinator. The package and SSH private key must be readable there.
- Configure SSH key authentication from the Primary host to every target host.
- For new installations, each node’s `home_path` parent directory must be writable.
- When adding a node with an explicit `dbs_path`, the directory must already exist on the target host and be writable.
- If a separate license is required, prepare the package and licensing procedure before automatic startup. Do not invent a license property in the YAML.
- Complete [Cluster Environment Preparation](/dbms-v2/operations/install/cluster-edition/#preparation-environment-cluster-edition).

### Workflow {#workflow}

| Step | Document |
|------|------|
| 1. Write cluster.yaml | [Write cluster.yaml](/dbms-v2/operations/install/cluster-edition/#machclusterctl-cluster-yaml) |
| 2. Validate the YAML | [YAML Validation](/dbms-v2/operations/install/cluster-edition/#machclusterctl-validation-yaml) |
| 3. Install and start | [Initial Installation](/dbms-v2/operations/install/cluster-edition/#machclusterctl-initial) |
| 4. Inspect state | [First installation and status check](/dbms-v2/operations/install/cluster-edition/#machclusterctl-initial) |
| 5. Make later configuration changes | [Cluster Operations](/dbms-v2/operations/admin/cluster/) |
| 6. Recover from a failure | [Cluster Troubleshooting](/dbms-v2/troubleshooting/cluster/) |

---

<a id="machclusterctl-cluster-yaml"></a>

### Write cluster.yaml {#write-cluster-yaml}

The following YAML uses the three hosts and 11 nodes introduced earlier. Create it on `192.168.1.10` and replace the sample package, addresses, and key paths with your deployment values. Review the shared `defaults` first, then compare the overrides for each node.

`cluster.yaml` declares the nodes and their paths. Replace the example addresses with actual hosts. `origin_path` is the archive read on the Primary Coordinator host where the command runs. `home_path` and `dbs_path` belong to the node's host. `deployer` references the Deployer that will deploy and control that node.

#### Example file {#example-file}

```yaml
version: "1"

cluster:
  name: mc-prod

  hosts:
    node1:
      address: machbase@192.168.1.10
    node2:
      address: machbase@192.168.1.11
    node3:
      address: machbase@192.168.1.12

  package:
    name: machbase
    origin_path: /home/machbase/packages/machbase-cluster-8.7.0.official-LINUX-X86-64-release.tgz

  ssh:
    key_file: /home/machbase/.ssh/id_rsa

  defaults:
    coordinator:
      home_path: /home/machbase/coordinator
      cluster_link_port: 5101
      http_admin_port: 5102
    deployer:
      home_path: /home/machbase/deployer
      cluster_link_port: 5201
      http_admin_port: 5202
    lookup:
      home_path: /home/machbase/lookup
      cluster_link_port: 5301
    broker:
      home_path: /home/machbase/broker
      cluster_link_port: 5401
      service_port: 5656
    warehouse:
      home_path: /home/machbase/warehouse
      cluster_link_port: 5501
      service_port: 5500

  coordinators:
    - alias: coord-primary-1
      host: node1
      role: primary

    - alias: coord-secondary-1
      host: node2
      role: secondary

  deployers:
    - alias: deployer-1
      host: node1

    - alias: deployer-2
      host: node2

    - alias: deployer-3
      host: node3

  lookup:
    - alias: lookup-master-1
      host: node1
      deployer: deployer-1
      type: master

    - alias: lookup-monitor-1
      host: node2
      deployer: deployer-2
      type: monitor

  brokers:
    - alias: broker-1
      host: node1
      deployer: deployer-1
      dbs_path: /data/machbase/broker-1/dbs

    - alias: broker-2
      host: node2
      deployer: deployer-2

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

#### Field reference {#field-reference}

| Item | Description |
|------|------|
| `version` | YAML schema version. Use `"1"`. |
| `cluster.name` | Cluster name, also used to confirm `destroy` |
| `cluster.hosts` | Host aliases and SSH addresses referenced by nodes. Write `address` in `user@host` format. |
| `cluster.package.name` | Package name registered with the Coordinator |
| `cluster.package.origin_path` | Path to the package archive used as input for `install`, `apply` and `upgrade` |
| `cluster.package.registered_path` | Path to the Coordinator package repository as observed by `export`. This path does not specify the input archive for execution. |
| `cluster.ssh.key_file` | Private key path for connecting to each target server. No password field is used. |
| `cluster.defaults` | Role-specific `home_path`, `cluster_link_port`, and `service_port` defaults |
| `cluster.coordinators` | Coordinator nodes. Set `role` to `primary` or `secondary`. |
| `cluster.deployers` | Deployer nodes |
| `cluster.lookup` | Lookup nodes. Set `type` to `master`, `monitor` or `slave`. |
| `cluster.brokers` | Broker nodes. Clients use `service_port` for SQL connections. |
| `cluster.warehouse_groups` | Warehouse groups and their members |

#### Redundancy and placement {#redundancy-and-placement}

- Two Coordinators (Primary and Secondary for HA)
- At least one Deployer
- One `master` Lookup and at least one `monitor`
- At least two Brokers for load balancing
- Two Warehouses per group for high availability through replication

For two or more nodes of the same type on a server, specify `home_path` and ports explicitly for the second and subsequent nodes to prevent conflicts.

Set the Coordinator and Deployer administration ports with `http_admin_port`.

You can set `dbs_path` for Broker and Warehouse nodes. `dbs_path` refers to the data file path on the node’s host. If omitted, the default `DBS_PATH` behavior of `machcoordinatoradmin --add-node` applies.

For compatibility, the older `cluster.package.path` is still accepted as input. Use `origin_path` in new YAML files.

Use `http_admin_port` only for Coordinator and Deployer. Omit HTTP port fields for Broker, Lookup, and Warehouse.

Validate the configuration after you finish editing it.

---

<a id="machclusterctl-validation-yaml"></a>

### Validate the YAML {#validate-the-yaml}

Check `cluster.yaml` before using it for an installation. `validate` checks the YAML syntax, required values, aliases, port conflicts, and topology relationships without deploying.

#### Validation command {#validation-command}

```bash
machclusterctl validate -f cluster.yaml
```

#### Checks {#checks}

| Item | Description |
|------|------|
| YAML syntax | Parsing errors |
| Environment substitution | Whether `${VAR}` and `${VAR:-default}` expressions can be resolved |
| Required fields | Missing cluster name, hosts, packages or required values for individual nodes |
| Aliases | Duplicate node aliases |
| Port conflicts | Conflicts between ports declared on the same host |
| Topology | Primary Coordinator, Lookup master/monitor, and Deployer references |

#### Example output {#example-output}

```text
Validation passed.
```

Correct reported errors and validate again.

#### Inspect the installation plan {#inspect-the-installation-plan}

Use `install --dry-run --verbose` to inspect SSH access, package availability, remote directory permissions, and the proposed actions.

```bash
machclusterctl install -f cluster.yaml --dry-run --verbose
```

After installation, `apply --dry-run` compares current state with the YAML and displays the change plan without applying remote changes.

```bash
machclusterctl apply -f cluster.yaml --dry-run --verbose
```

#### Common errors {#common-errors}

| Error | Cause | Correction |
|------|------|------|
| `field ... not found` | Unsupported YAML key | Use a supported `cluster.*` field |
| `required field ...` | Missing required value | Add the reported field |
| `duplicate alias` | Reused alias | Assign unique node aliases |
| `port conflict` | Same port on the same host | Assign a different port. Changing only the home directory does not resolve a port conflict. |
| `deployer ... not found` | A Lookup, Broker or Warehouse refers to a Deployer that does not exist. | Set `deployer` to a configured Deployer alias or host:port |

---

<a id="machclusterctl-initial"></a>

### Initial installation {#initial-installation}

After writing and validating `cluster.yaml`, review the installation plan before installing the cluster.

#### 1. Install the Cluster {#1-install-the-cluster}

Review the execution plan and preflight results before distributing packages and initializing nodes.

```bash
machclusterctl install -f cluster.yaml --dry-run --verbose
```

If the checks pass, run the installation.

```bash
machclusterctl install -f cluster.yaml --yes --verbose
```

The command performs the following steps automatically.

1. Copies and extracts packages on each node.
2. Generates each node's `machbase.conf` and configures ports.
3. Initializes the Coordinator database.
4. Registers each node with the Coordinator.

#### 2. Start the Cluster {#2-start-the-cluster}

`install` prepares and starts the Coordinator, Deployer, Lookup, Broker, and Warehouse nodes. Go directly to step 3 after installation. Use the following command with the Primary home only to restart a cluster you stopped later.

```bash
export MACHBASE_COORDINATOR_HOME=/home/machbase/coordinator
machclusterctl start
```

<a id="machclusterctl-status-check-state"></a>

#### 3. Check state {#3-check-state}

```bash
export MACHBASE_COORDINATOR_HOME=/home/machbase/coordinator
machclusterctl status
```

Specify the home explicitly when switching between Coordinator installations on one server.

```bash
machclusterctl status --coordinator /home/machbase/coordinator
```

Output follows `machcoordinatoradmin --cluster-status-full --verbose`. The example shows a few rows to illustrate the columns. In the actual output, check nodes in every role. A Coordinator or Broker can have a role-specific state such as `primary` or `leader`. Compare the number of registered nodes and each role’s desired and actual states. The rows need not all show `normal`.

| Role | Link address in the example | What to check |
|---|---|---|
| Coordinator | 192.168.1.10:5101, 192.168.1.11:5101 | Primary and Secondary states and connectivity |
| Deployer | 192.168.1.10:5201, 192.168.1.11:5201, 192.168.1.12:5201 | Deployment nodes running on all three hosts |
| Lookup | 192.168.1.10:5301, 192.168.1.11:5301 | Registration of master and monitor |
| Broker | 192.168.1.10:5401, 192.168.1.11:5401 | Roles and SQL connectivity of both nodes |
| Warehouse | 192.168.1.11:5501, 192.168.1.12:5501 | Both nodes in group1 with replication running |

Compare the target and current states under `Desired & Actual State`. Also check `RP State`, disk utilization, and response times.

#### 4. Test client connections {#4-test-client-connections}

Connect to a Broker node at its IP address and SQL port.

```bash
machsql -s 192.168.1.11 -P 5656 -u SYS
# Mach>
```

After entering your password, follow [verify Broker SQL and group replication](/dbms-v2/operations/install/validation-checklist/#cluster) at `Mach>`. Skip the shutdown commands below if the cluster is going into service.

#### Stop the Cluster {#stop-the-cluster}

Run this in the Primary administration shell after exiting the SQL client, and only for a planned shutdown. It affects connections across the service.

```bash
machclusterctl stop
```

---

<a id="cluster-post-install-operations"></a>

<a id="machclusterctl-configuration-change-alter"></a>
<a id="machclusterctl-failure-recovery"></a>

### After installation {#after-installation}

For topology changes, node addition/removal, and recovery, follow [Cluster Operations](/dbms-v2/operations/admin/cluster/). For failure classification and recovery decisions, see [Cluster Troubleshooting](/dbms-v2/troubleshooting/cluster/).

<a id="manual-machcoordinatoradmin"></a>

## Deploy manually with machcoordinatoradmin {#deploy-manually-with-machcoordinatoradmin}

If `machclusterctl` is unavailable, prepare the Coordinator and Deployer manually and register packages and nodes. Skip these creation commands after automatic deployment. The manual example uses different IP addresses from the preceding YAML. Switch hosts and shells as indicated for each role.

{{< v2-path "Manual deployment sequence" "Prepare packages" "Coordinator" "Deployer" "Register packages" "Data nodes" "Validation" >}}

| Host | Role |
|---|---|
| `192.168.1.10` | Primary Coordinator, Deployer, Lookup master |
| `192.168.1.11` | Deployer, Lookup monitor, Broker |
| `192.168.1.13` | Deployer, first Warehouse in group1 |
| `192.168.1.14` | Deployer, replica Warehouse in group1 |
| `192.168.1.20` | Optional Secondary Coordinator |

Separate homes and ports for roles on the same host. Prepare a Deployer on each host containing data-processing nodes and match the node's `--deployer` address to that host.

### Manual deployment sequence {#manual-deployment-sequence}

1. Read [Package Preparation](/dbms-v2/operations/install/cluster-edition/#manual-machcoordinatoradmin-package) and prepare full and lightweight packages.
2. Install and start [Coordinator and Deployers](/dbms-v2/operations/install/cluster-edition/#manual-machcoordinatoradmin-coordinator-deployer).
3. [Register the package](#register-package) — register the lightweight package with the running Coordinator
4. Register and start [Lookup, Broker, and Warehouse](/dbms-v2/operations/install/cluster-edition/#manual-machcoordinatoradmin-lookup-broker-warehouse).
5. [Check overall state](#manual-machcoordinatoradmin-status-check-node-state) after registration and startup.

### Comparison with machclusterctl {#comparison-with-machclusterctl}

| Item | machclusterctl | Manual deployment |
|------|---------------|----------|
| Configuration | One cluster.yaml file | Edit machbase.conf directly on each node |
| Package deployment | Automated remote copy | Install the Coordinator and Deployer directly. The Deployer deploys the Broker and Warehouse nodes. |
| Node registration | Automatic | Run `machcoordinatoradmin --add-node` manually |
| Start and stop all nodes | `machclusterctl start/stop` | Individual node commands |

Manual deployment offers direct control but requires tracking every host and role. For new installations, start with `machclusterctl` when available.

---

<a id="manual-machcoordinatoradmin-package"></a>

### Package preparation and registration {#package-preparation-and-registration}

For a manual Cluster Edition deployment, install the full package and set the environment variables on the Coordinator and Deployer hosts. Register the lightweight package for Brokers and Warehouses only after the Coordinator is running.

#### Package types {#package-types}

Cluster Edition provides two packages.

| Package | Target node | Package contents |
|--------|-----------|------|
| Full package | Coordinator, Deployer | All executables |
| Lightweight package | Broker, Warehouse | Smaller package containing only the files needed to process data |

Example filenames
- Full package `machbase-cluster-8.7.0.official-LINUX-X86-64-release.tgz`
- Lightweight package `machbase-cluster-8.7.0.official-LINUX-X86-64-release-lightweight.tgz`

#### Install full packages {#install-full-packages}

Copy and extract the full package on the Coordinator and Deployer nodes.

##### Coordinator host {#coordinator-host}

```bash
# Run on the Coordinator host
mkdir -p /home/machbase/coordinator
scp machbase@package-host:/path/to/machbase-cluster-8.7.0.official-LINUX-X86-64-release.tgz /home/machbase/
tar zxf /home/machbase/machbase-cluster-8.7.0.official-LINUX-X86-64-release.tgz -C /home/machbase/coordinator
```

##### Each Deployer host {#each-deployer-host}

```bash
mkdir -p /home/machbase/deployer
scp machbase@package-host:/path/to/machbase-cluster-8.7.0.official-LINUX-X86-64-release.tgz /home/machbase/
tar zxf /home/machbase/machbase-cluster-8.7.0.official-LINUX-X86-64-release.tgz -C /home/machbase/deployer
```

Do not manually extract the lightweight package into Broker or Warehouse homes here. After it is registered, the Deployer selected by `--add-node` deploys it to `--home-path`.

#### Set role-specific environments {#set-role-specific-environments}

Replace `package-host` and `/path/to/` with the actual package location. Use separate management shells for Coordinator and Deployer even when they share a host. Apply these settings to the appropriate shell and use the same values for services or login initialization files.

```bash
# Coordinator management shell
export MACHBASE_COORDINATOR_HOME=/home/machbase/coordinator
export MACHBASE_HOME=$MACHBASE_COORDINATOR_HOME
export PATH=$MACHBASE_HOME/bin:$PATH
export LD_LIBRARY_PATH="$MACHBASE_HOME/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
```

```bash
# Separate Deployer management shell
export MACHBASE_DEPLOYER_HOME=/home/machbase/deployer
export MACHBASE_HOME=$MACHBASE_DEPLOYER_HOME
export PATH="$MACHBASE_HOME/bin:$PATH"
export LD_LIBRARY_PATH="$MACHBASE_HOME/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
```

---

<a id="manual-machcoordinatoradmin-coordinator-deployer"></a>

### Install Coordinator and Deployers {#install-coordinator-and-deployers}

Prepare the packages first, then start the Coordinator before registering Deployers.

#### Coordinator {#coordinator-2}

##### 1. Configure machbase.conf {#1-configure-machbase-conf}

Edit `$MACHBASE_COORDINATOR_HOME/conf/machbase.conf`.

```bash
vi $MACHBASE_COORDINATOR_HOME/conf/machbase.conf
```

Key settings

```
CLUSTER_LINK_HOST    = 192.168.1.10   # IP address of this node
CLUSTER_LINK_PORT_NO = 5101
HTTP_ADMIN_PORT      = 5102
```

##### 2. Create metadata and start {#2-create-metadata-and-start}

```bash
machcoordinatoradmin -c
machcoordinatoradmin -u
```

##### 3. Register the Coordinator itself {#3-register-the-coordinator-itself}

```bash
machcoordinatoradmin --add-node="192.168.1.10:5101" \
  --node-type=coordinator \
  --http-admin-port=5102
```

##### 4. Verify registration {#4-verify-registration}

```bash
machcoordinatoradmin --cluster-status
```

#### Optional Secondary Coordinator {#optional-secondary-coordinator}

Add a Secondary Coordinator for high availability.

After deploying the package and configuring `machbase.conf` on the Secondary node, register it first **on the Primary Coordinator**.

```bash
# Register from the Primary first
machcoordinatoradmin --add-node="192.168.1.20:5101" \
  --node-type=coordinator \
  --http-admin-port=5102

# Then start the Secondary node and specify the Primary with --primary.
machcoordinatoradmin -u --primary=192.168.1.10:5101
```

Finish registering the Secondary on the Primary before starting the Secondary.

#### Install the Deployer {#install-the-deployer}

Perform these steps on every Deployer host in the manual layout. Replace `CLUSTER_LINK_HOST` with that host's own IP. Copying another host's address would make the communication address inconsistent with the actual process location.

##### 1. Configure machbase.conf {#1-configure-machbase-conf-2}

```
CLUSTER_LINK_HOST    = 192.168.1.10   # Deployer node IP
CLUSTER_LINK_PORT_NO = 5201
HTTP_ADMIN_PORT      = 5202
```

##### 2. Start the Deployer {#2-start-the-deployer}

```bash
machdeployeradmin -c
machdeployeradmin -u
```

##### 3. Register Deployers with the Coordinator {#3-register-deployers-with-the-coordinator}

After all Deployers are running, register them in the management shell of the Primary Coordinator.

```bash
machcoordinatoradmin --add-node="192.168.1.10:5201" \
  --node-type=deployer \
  --http-admin-port=5202

machcoordinatoradmin --add-node="192.168.1.11:5201" \
  --node-type=deployer --http-admin-port=5202
machcoordinatoradmin --add-node="192.168.1.13:5201" \
  --node-type=deployer --http-admin-port=5202
machcoordinatoradmin --add-node="192.168.1.14:5201" \
  --node-type=deployer --http-admin-port=5202
```

### Register the package with the Coordinator {#register-package}

To start a Broker and a Warehouse from the Coordinator, you must register the lightweight package with the Coordinator. Install the Coordinator and Deployer, start the Coordinator, then run the following command.

```bash
$MACHBASE_COORDINATOR_HOME/bin/machcoordinatoradmin --add-package=machbase \
  --file-name="/home/machbase/machbase-cluster-8.7.0.official-LINUX-X86-64-release-lightweight.tgz"
```

When you register Brokers and Warehouses with `--add-node` later, reference the installed package using `--package-name=machbase`.

---

<a id="manual-machcoordinatoradmin-lookup-broker-warehouse"></a>

### Install Lookup, Broker, and Warehouse {#install-lookup-broker-and-warehouse}

Once the Coordinator and Deployers are ready, register the Lookup, Broker and Warehouse nodes with the Coordinator and start them. Use `--add-package` to register the lightweight package with the Coordinator before registering any Brokers or Warehouses.

<a id="lookup-nodes-ref"></a>

#### Lookup nodes {#lookup-nodes}

Register and start the master and monitor. This example places them on the Primary and Broker hosts, using the local Deployer on each. Confirm that the homes are not used by existing Lookup nodes.

```bash
machcoordinatoradmin --add-node="192.168.1.10:5301" \
  --node-type=lookup \
  --lookup-type=master \
  --deployer="192.168.1.10:5201" \
  --home-path="/home/machbase/lookup"

machcoordinatoradmin --add-node="192.168.1.11:5301" \
  --node-type=lookup \
  --lookup-type=monitor \
  --deployer="192.168.1.11:5201" \
  --home-path="/home/machbase/lookup"

machcoordinatoradmin --startup-node="192.168.1.10:5301"
machcoordinatoradmin --startup-node="192.168.1.11:5301"
```


#### Broker {#broker-2}

##### 1. Check registration settings {#1-check-registration-settings}

The node configuration is generated during `--add-node` and deployed through the Deployer. Choose the cluster link and SQL service ports before registration. Do not configure an HTTP management port for Broker.

```
CLUSTER_LINK_HOST    = 192.168.1.11   # Broker node IP
CLUSTER_LINK_PORT_NO = 5401
PORT_NO              = 5656           # Client connection port
```

##### 2. Register from the Coordinator {#2-register-from-the-coordinator}

Run on the Coordinator node.

```bash
machcoordinatoradmin --add-node="192.168.1.11:5401" \
  --node-type=broker \
  --deployer="192.168.1.11:5201" \
  --package-name=machbase \
  --home-path="/home/machbase/broker" \
  --dbs-path="/data/machbase/broker_dbs" \
  --port-no=5656
```

| Parameter | Description |
|---------|------|
| `--add-node` | Node IP:CLUSTER_LINK_PORT_NO |
| `--node-type` | `broker` / `warehouse` / `lookup` |
| `--deployer` | IP:CLUSTER_LINK_PORT_NO of the Deployer that installs and controls the node |
| `--package-name` | Name of the package registered with the Coordinator |
| `--home-path` | Node installation home |
| `--dbs-path` | Data path for a Broker or Warehouse. The default is `DBS_PATH`. |
| `--port-no` | SQL or node service port |
| `--replication` | This is the replication manager address of the Warehouse itself. Keep it distinct from the peer node’s address. Use `host:port` format. |

##### 3. Start the nodes {#3-start-the-nodes}

Start the node from the Coordinator.

```bash
machcoordinatoradmin --startup-node="192.168.1.11:5401"
```

#### Warehouses {#warehouses}

Warehouse nodes belong to groups. Nodes in the same group replicate data.

##### 1. Check registration settings {#1-check-registration-settings-2}

`--add-node` generates the Warehouse configuration file. The Deployer distributes it to the target node. Finalize the cluster communication port, service port, and replication manager address before registration.

```
CLUSTER_LINK_HOST    = 192.168.1.13
CLUSTER_LINK_PORT_NO = 5501
PORT_NO              = 5500
```

##### 2. Register the nodes {#2-register-the-nodes}

```bash
machcoordinatoradmin --add-node="192.168.1.13:5501" \
  --node-type=warehouse \
  --deployer="192.168.1.13:5201" \
  --package-name=machbase \
  --home-path="/home/machbase/warehouse_g1_1" \
  --dbs-path="/data/machbase/warehouse_g1_1_dbs" \
  --port-no=5500 \
  --replication=192.168.1.13:5502 \
  --group=group1 \
  --no-replicate

machcoordinatoradmin --add-node="192.168.1.14:5501" \
  --node-type=warehouse \
  --deployer="192.168.1.14:5201" \
  --package-name=machbase \
  --home-path="/home/machbase/warehouse_g1_2" \
  --dbs-path="/data/machbase/warehouse_g1_2_dbs" \
  --port-no=5500 \
  --replication=192.168.1.14:5502 \
  --group=group1
```

There is no separate `--add-group` step. Specify the Warehouse group with `--group` when registering each node.

##### 3. Start the nodes {#3-start-the-nodes-2}

```bash
machcoordinatoradmin --startup-node="192.168.1.13:5501"
machcoordinatoradmin --startup-node="192.168.1.14:5501"
```

<a id="manual-machcoordinatoradmin-status-check-node-state"></a>

#### Check all nodes {#check-all-nodes}

Check status after registering all nodes.

```bash
machcoordinatoradmin --cluster-status
```

The cluster is running normally when the Coordinator, Lookup, Broker and Warehouse nodes show the expected states for their roles. For example, the Coordinator may show `primary`, a Broker `leader` and a Warehouse `normal`, `sync-active` or `sync-standby`.


#### Verify the first connection {#verify-the-first-connection}

Connect to the manual example’s Broker at `192.168.1.11:5656`. Run `SELECT BINARY_SIGNATURE, EDITION FROM V$VERSION;` and follow [sample queries and group checks](/dbms-v2/operations/install/validation-checklist/#cluster). For starting and stopping individual nodes or restoring their status after the initial checks, see [Cluster operations](/dbms-v2/operations/admin/cluster/) and [Cluster troubleshooting](/dbms-v2/troubleshooting/cluster/).
