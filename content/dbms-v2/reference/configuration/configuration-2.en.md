---
type: dbms-v2
title: "Cluster node addresses and ports"
weight: 20
toc: true
original: /dbms/reference/configuration/configuration-2/
description: "Find ports for SQL, internal connections, HTTP administration, and replication by node role. Check which timeouts use microseconds."
nextstep: operations/install/cluster-edition
---

{{< v2-lookup "Find a node setting" "Try PORT or Warehouse" >}}

If an on-site collector cannot connect to a Broker, check **the collector’s destination port**. SQL connections will fail on cluster link and administration ports, even if those ports are open on the same server.

| Task | Settings and roles to check together |
|---|---|
| SQL connections from collectors and dashboards | Broker `PORT_NO` and the address specified by the client |
| Node registration and internal communication | `CLUSTER_LINK_HOST` and `CLUSTER_LINK_PORT_NO` on the node to register |
| Status checks with management tools | `HTTP_ADMIN_PORT` on the Coordinator and Deployer |
| Storage paths and replication status | Warehouse `DBS_PATH`, service port and replication manager port |
| Managing reference data | Check the Lookup node’s cluster link and role separately from the purpose of a [LOOKUP table](/dbms-v2/tables/lookup/). |

Compare node addresses with the [installation example](/dbms-v2/operations/install/cluster-edition/) and the [configuration by role](/dbms-v2/architecture/cluster/). The Coordinator and Deployer each use `conf/machbase.conf` under their own installation home. For Brokers and Warehouses, inspect the settings generated during registration and deployed to the target node. Values can differ between nodes.

{{< dbms_since >}}

## Coordinator settings {#coordinator-settings}

The Coordinator manages cluster-wide metadata and node status.

| Property | Default | Description |
|----------|--------|------|
| `CLUSTER_LINK_HOST` | localhost | Coordinator cluster link address. In a multi-host deployment, specify the actual address for communication between nodes. |
| `CLUSTER_LINK_PORT_NO` | 3868 | Internal cluster communication port |
| `CLUSTER_LINK_THREAD_COUNT` | 16 | Number of cluster link processing threads |
| `CLUSTER_LINK_MAX_LISTEN` | 512 | Maximum number of listening connections on the cluster link |
| `CLUSTER_LINK_MAX_POLL` | 4096 | Maximum number of poll events on the cluster link |
| `CLUSTER_LINK_BUFFER_SIZE` | 33554432 | Cluster link buffer size in bytes. The default is 32 MB. |
| `HTTP_ADMIN_PORT` | 5779 | Coordinator/Deployer administration REST port |
| `HTTP_THREAD_COUNT` | 2 | Number of administration REST request threads |

If the administration port differs from the file, check `MACHBASE_HTTP_ADMIN_PORT` in the server startup environment. A valid numeric environment value takes precedence. [HTTP_PORT_NO](/dbms-v2/reference/configuration/configuration/#removed-properties-870) was a database HTTP service setting whose support ended in 8.7. `HTTP_ADMIN_PORT` remains the cluster administration port.

## Cluster link timeouts {#cluster-link-timeouts}

The following settings use **microseconds** (μs). Enter `5000000` for five seconds. Distinguish the limit for a single connection attempt, the period for retrying after failure and the wait for a response on an open connection. [QUERY_TIMEOUT](/dbms-v2/sql/syntax/system-session-alter-syntax/#set-query_timeout) controls SQL execution in seconds separately.

| Property | Default (μs) | Description |
|----------|-----------|------|
| `CLUSTER_LINK_ACCEPT_TIMEOUT` | 5000000 | Accept timeout (5 seconds) |
| `CLUSTER_LINK_CHECK_INTERVAL` | 1000000 | Connection status check interval (1 second) |
| `CLUSTER_LINK_CONNECT_RETRY_TIMEOUT` | 60000000 | Maximum connection retry duration (60 seconds) |
| `CLUSTER_LINK_CONNECT_TIMEOUT` | 5000000 | Connection timeout (5 seconds) |
| `CLUSTER_LINK_HANDSHAKE_TIMEOUT` | 5000000 | Handshake timeout (5 seconds) |
| `CLUSTER_LINK_RECEIVE_TIMEOUT` | 30000000 | Receive timeout (30 seconds) |
| `CLUSTER_LINK_SEND_TIMEOUT` | 30000000 | Send timeout (30 seconds) |
| `CLUSTER_LINK_REQUEST_TIMEOUT` | 60000000 | Request timeout (60 seconds) |
| `CLUSTER_LINK_SESSION_TIMEOUT` | 3600000000 | Session timeout (1 hour) |
| `CLUSTER_LINK_LONG_WAIT_INTERVAL` | 1000000 | Long wait interval (1 second) |
| `CLUSTER_LINK_LONG_TERM_CALLBACK_INTERVAL` | 1000000 | Long-term callback interval (1 second) |

## Broker settings {#broker-settings}

A Broker accepts client queries and distributes them across Warehouses. Its `machbase.conf` contains common server and cluster settings. Supported properties and defaults vary by edition and role. Review them before copying any settings from Standard Edition.

| Property | Default | Description |
|----------|--------|------|
| `PORT_NO` | 5656 | Client connection port |
| `QUERY_PARALLEL_FACTOR` | 4 | Number of parallel query processing threads (Cluster default) |
| `CLUSTER_LINK_HOST` | localhost | Specify the cluster link address of the Broker to register. |
| `CLUSTER_LINK_PORT_NO` | 3868 | Check the Broker cluster communication port assigned during deployment. |

## Warehouse settings {#warehouse-settings}

A Warehouse stores and processes the actual data. It uses the following cluster settings in addition to storage settings. Properties exclusive to Standard Edition, such as `DDL_LOCK_TIMEOUT`, are not supported in Cluster Edition.

| Property | Default | Description |
|----------|--------|------|
| `PORT_NO` | 5656 | Warehouse service port |
| `CLUSTER_LINK_HOST` | localhost | Specify the cluster link address of the Warehouse to register. |
| `CLUSTER_LINK_PORT_NO` | 3868 | Check the Warehouse cluster communication port assigned during deployment. |
| `DBS_PATH` | ?/dbs | Warehouse data file directory |

## Checking Cluster status {#checking-cluster-status}

Use the following command to list Coordinator system properties. Verify the installation home and target Coordinator first.

```bash
machcoordinatoradmin --configure
```

The next example selects the `decision` configuration key managed by the Coordinator. Use `--configure` for the system property list and `--configuration` for configuration keys.

```bash
machcoordinatoradmin --configuration=decision
```

## Example Cluster port allocation {#example-cluster-port-allocation}

The two examples use different port assignments. Compare your deployment with the one that matches it. Service, link and HTTP administration ports are not interchangeable.

### Configuration from the installation guide {#configuration-from-the-installation-guide}

| Role | SQL or node service | Cluster link | HTTP administration | Replication manager |
|---|---:|---:|---:|---:|
| Coordinator | — | 5101 | 5102 | — |
| Deployer | — | 5201 | 5202 | — |
| Lookup | — | 5301 | — | — |
| Broker | 5656 | 5401 | — | — |
| Warehouse | 5500 | 5501 | — | 5502 |

In this configuration, register the Broker on port 5401 and use port 5656 for application SQL. `machclusterctl` assigns the Warehouse replication manager the service port number plus 2. See also [Register nodes and check status](/dbms-v2/reference/command-line-tools/machcoordinatoradmin/).

### Different service ports on one host {#different-service-ports-on-one-host}

This configuration retains the service and link port assignments for the Broker and two Warehouses in the earlier single-host example. The Warehouses share one host, so they use separate service ports, 5400 and 5500.

| Node | Service Port | HTTP administration port | Cluster Link Port | Replication manager port |
|---|---:|---:|---:|---:|
| Coordinator | — | 5102 | 5101 | — |
| Deployer | — | 5202 | 5201 | — |
| Broker | 5757 | — | 5301 | — |
| Warehouse-A1 | 5400 | — | 5401 | 5402 |
| Warehouse-A2 | 5500 | — | 5501 | 5502 |

In this example, port 5301 carries the Broker link. Reusing port 5301 from the first example for a Lookup node on this host causes a conflict. Do not assign a separate HTTP administration port 5302 to the Broker. For nodes outside the table, host addresses and the startup order, see the [Cluster installation procedure](/dbms-v2/operations/install/cluster-edition/).
