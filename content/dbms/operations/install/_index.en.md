---
type: dbms
title: "Installation and upgrades"
weight: 10
toc: true
description: "Choose the right procedure for a new or existing server, then run SQL to verify the installation."
nextstep: operations/install/pre-install-preparation
aliases:
  - /dbms/installation-deployment-upgrade/
  - /dbms-9.0/installation-deployment-upgrade/
---

{{< dbms_since >}}

**Installation** prepares the server software, configuration and data location for startup. An
**upgrade** moves existing data and applications to a newer release. Before replacing binaries,
check that you can recover the old environment and that the new release can read its storage
format.

## Choose an installation path {#choose-an-installation-path}

**If a database is already in use**, check its installation home and data location and start with the [pre-upgrade checks](/dbms/operations/install/upgrade/). Never run initialization commands for a fresh installation in a home that contains existing data.

| Current environment | First step | Completion criteria |
|---|---|---|
| Server already running | [Verify the installation](/dbms/operations/install/validation-checklist/) | Confirm the target server version, edition, and privileges |
| Standalone Linux server | [Install the Standard package](/dbms/operations/install/standard-edition/#linux-tarball) | Create a database, start the server, and connect with SQL |
| Docker exercise | [Install in a container](/dbms/operations/install/standard-edition/#linux-docker) | Check the data volume and host port |
| Standalone Windows server | [ZIP file or installation wizard](/dbms/operations/install/standard-edition/#windows) | Verify the installation home and server status |
| Distributed storage and replication across nodes | [Configure Cluster Edition](/dbms/operations/install/cluster-edition/#overview) | Check Broker connections, node status, and replication |
| Migrate from 8.7 to 9.0 | [Storage format changes](/dbms/operations/install/upgrade/#storage-format-migration) | Export and reload the data into a new database, then compare |

{{< dbms_since "v8.5.0" >}} For 8.5 package names and installation order, follow the [8.5 installation guide](/dbms-8.5/getting-started/installation/).
Package filenames in this manual are examples. Select the edition, version, operating system, and CPU architecture for your server.

### One server or multiple nodes? {#one-server-or-multiple-nodes}

Standard Edition processes SQL and stores data on a single server. Check ingestion volume, retention period, and concurrent queries with a representative workload. If you need TRANSACTION, Restore, or Mount, check [support by edition](/dbms/reference/support-scope-constraints/edition/).

Cluster Edition distributes roles across Coordinator, Deployer, Lookup, Broker, and Warehouse nodes. Plan inter-node communication, replica placement, and spare capacity after a failure. Test with actual queries and data because node count alone is a poor predictor of throughput. Start with the [edition comparison](/dbms/concepts/concepts-edition/).

### Distinguish the installation components {#distinguish-the-installation-components}

| Target | Information to verify | Common mistake |
|---|---|---|
| Distribution package | Version, edition, OS, CPU, binaries, and libraries | Opening existing storage with a different package version |
| Installation home | `MACHBASE_HOME` and `conf/machbase.conf` | Mixing binaries and configuration from different homes |
| Data storage path | Actual location, free space, and permissions for `DBS_PATH` | Backing up the home directory alone and missing external storage |
| Server instance or node | Process status, logs, connection address, and port | Trying to connect an SQL application to the management port |
| Logical database | Database name, tables, user, and privileges for the connection | Confusing physical initialization with logical database creation |

`machadmin -c` creates the database files for a new instance.
{{< dbms_since "v8.7.0" >}} In Standard Edition, use `CREATE DATABASE` to add a logical database
to an instance that is already running. See [managing multiple databases](/dbms/operations/admin/multi-database/).

## Installation sequence {#installation-sequence}

### Standard Edition {#standard-edition}

{{< dbms-path "Single-server installation" "Check the environment" "Install the package" "Verify home and settings" "Create and start the database" "Verify with SQL" >}}

1. Check the package, service account, storage, and ports in [preparation for installation](/dbms/operations/install/pre-install-preparation/).
2. Choose **one** installation method from the table above. Set up a dedicated home and environment variables.
3. Check `PORT_NO` and `DBS_PATH`. For a separate license, see [installing a license](/dbms/operations/install/pre-install-preparation/#license).
4. Create a new database and start the server in the order given for your chosen method. Skip initialization if the wizard or container already created the database.
5. Follow [installation verification](/dbms/operations/install/validation-checklist/) to check the connection, version, license, and SQL execution.

### Cluster Edition {#cluster-edition}

{{< dbms-path "Cluster installation" "Map hosts and nodes" "Check privileges and ports" "Choose a deployment method" "Start the cluster" "Check Brokers and replication" >}}

1. Complete [common preparations](/dbms/operations/install/pre-install-preparation/) and [node-specific setup](/dbms/operations/install/cluster-edition/#preparation-environment-cluster-edition).
2. Decide each node’s home and address, the ports for SQL, management, and inter-node communication, and the Warehouse replication groups.
3. Choose [automatic deployment with machclusterctl](/dbms/operations/install/cluster-edition/#machclusterctl) or [manual deployment with administration tools](/dbms/operations/install/cluster-edition/#manual-machcoordinatoradmin).
4. Start the cluster and compare each node’s actual and intended states.
5. During [installation verification](/dbms/operations/install/validation-checklist/), test SQL through the Broker and check synchronization within each replication group separately. Different groups may hold different data.

## Upgrade {#upgrade}

Start by checking the [supported upgrade path](/dbms/operations/install/upgrade/). Review data formats, SQL, SDKs, settings, licenses, and backup and recovery procedures. Do not replace the entire production configuration with a sample from the new package.

Record representative query results and baseline counts before and after switchover. To revert, keep the previous binaries and the data and settings that version can read. Time a test restore in an isolated environment.

## Next steps {#next-steps}

Store your first records in the [10-minute quick start](/dbms/getting-started/quick-start/), then use [schema design](/dbms/schema-design/) to choose tables for your application. Before production, prepare dedicated accounts, input error handling, retention, and backups. Plan checks for [monitoring](/dbms/operations/admin/diagnosis-observability/), [performance tuning](/dbms/operations/tuning/performance-approach/), and [Cluster operations](/dbms/operations/admin/cluster/).
