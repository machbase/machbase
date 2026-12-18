---
type: dbms-v2
toc: true
title: Query and management roles in Cluster Edition
weight: 20
description: Diagnose a distributed deployment by checking the connection endpoint, data location, and management path separately.
---

{{< dbms_since >}}

{{< v2-figure "cluster" >}}

| Role | Question | Check first |
|---|---|---|
| Broker | Can the application connect and receive results? | Host, port, and query status |
| Warehouse | Is data being stored and processed on the nodes? | Access to data, node health, distribution, and replication |
| Coordinator | Which nodes belong to the cluster? | Node registration, state, and cluster metadata |
| Deployer | Is the deployed software running? | Deployment results and processes |
| Lookup | Is reference data available? | Reference data and the path used to query it |

## When only one node is slow {#when-only-one-node-is-slow}

- Compare end-to-end response time with the load on each node for the same SQL. The data may be skewed toward one node, or a node may be recovering.
- Record the Broker the application used and the nodes that processed the data. Check all participating nodes before concluding the operation succeeded.
- Before reusing Standard Edition examples, check the [edition matrix](/dbms-v2/reference/support-scope-constraints/edition/) for TRANSACTION, recursive CTEs, and file queries.

[Installation and deployment](/dbms-v2/operations/install/cluster-edition/) · [Operate nodes](/dbms-v2/operations/admin/cluster/) · [Diagnose failures](/dbms-v2/troubleshooting/cluster/)
