---
type: dbms-v2
title: "Cluster node and connection failures"
weight: 60
toc: true
description: "Compare node status with actual read and write results to identify the first failure and the services affected."
original: /dbms/troubleshooting/cluster/
---

{{< dbms_since >}}

<a id="node-state-status-abnormal-cluster"></a>

## Abnormal Cluster node state {#abnormal-cluster-node-state}

Use the installed management tools to check every node in the target cluster. Save the status output and first error before restarting any processes or adding or removing nodes. If you use `machclusterctl`, first check the `cluster.yaml` file the command refers to and the deployment target.

```bash
machcoordinatoradmin --cluster-status
machclusterctl status
```

| Observation | Check first |
|---|---|
| The management tool cannot display the full configuration. | Target in the configuration file, first Coordinator error and response |
| Connections fail only with a specific Broker. | Broker status and the address and port used by the client |
| Failures affect only certain tags or writes. | Availability, replication and disk status of the relevant Warehouse group |
| Some nodes fail to start just after deployment. | Deployer history and differences in packages and settings across nodes |

1. Identify the role that reported the first error.
2. Align and compare logs from that node and its upstream roles.
3. Check host, process, disk, network, and configuration file change history.
4. Record replication and redistribution state and the client impact.
5. Follow [Recovery by node role](/dbms-v2/operations/admin/cluster/#recovery-state-status-warehouse) one node at a time. Compare overall status before and after each change.

Do not guess node names, service ports, or inter-node ports when running start/add/remove commands. Use the actual `cluster.yaml` and deployment tool help. For detailed operational restrictions, see [Cluster Operations](/dbms-v2/operations/admin/cluster/).

<a id="error-cluster-edition"></a>

## Cluster Edition restriction errors {#cluster-edition-restriction-errors}

```sql
SELECT * FROM V$VERSION;
```

To determine whether an error is an edition restriction, compare the current edition with [Support by Edition](/dbms-v2/reference/support-scope-constraints/edition/). Do not use unofficial workarounds for Standard-only features. Consider a supported Cluster feature that meets the same requirement or a separate Standard environment.

## Checks after recovery {#checks-after-recovery}

Simply counting healthy nodes can hide a data access problem. Reconnect through the Broker that failed and query the same tag and time range. For a write failure, identify the input rows that already succeeded, then compare missing input with retry results. Record the incident time, affected group, recovery procedure and outcome.
