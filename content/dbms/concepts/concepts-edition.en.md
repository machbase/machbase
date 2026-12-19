---
type: dbms
title: Choose Standard or Cluster
weight: 40
toc: true
description: Before choosing a node count, check the table types, search features, and recovery behavior you need.
aliases:
  - /dbms/core-concepts/concepts-edition/
  - /dbms-9.0/core-concepts/concepts-edition/
---

{{< dbms_since >}}

If you join motor histories to maintenance jobs and query files at **one site**, start with a [single Standard server](/dbms/architecture/standard/). To distribute time series storage and processing across nodes, plan for the [Cluster roles](/dbms/architecture/cluster/). Verify the features you need before selecting an edition.

Express applies a [license and resource policy](/dbms/operations/license/) to the Standard engine. An O in the support matrix means the feature is available. Storage and memory limits may still apply.

## Differences Between Standard and Cluster Editions {#differences-between-standard-and-cluster-editions}

### Standard Edition {#standard-edition}

A single DBMS server processes SQL and stores the data. With no inter-node deployment or communication to manage, it is a good starting point for development and single-server operation. Check whether you need Standard-only features such as TRANSACTION tables, Restore, and Mount.

Starting with one server does not necessarily mean the data set must be small. Measure whether the ingestion volume, query workload, and retention period fit within that server's CPU, memory, and storage capacity.

### Cluster Edition {#cluster-edition}

Coordinator, Deployer, Broker, Warehouse, and Lookup nodes have different roles.

| Node type | Role |
|---|---|
| Coordinator | Manage cluster metadata and node state |
| Deployer | Deploy packages and manage nodes |
| Broker | Accept application SQL connections and distribute queries |
| Warehouse | Store time-series data and execute queries |
| Lookup | Process cluster reference data |

Ordinary SQL applications connect to a Broker. Management tools use role-specific endpoints and ports, so distinguish SQL connection addresses from management addresses.

Distributing data across Warehouse groups and replicating data within a group serve different purposes. Distribution expands capacity and throughput; replication helps with failure recovery. Design node counts, replication state, client reconnection, and recovery procedures together.

### Feature Support Differences {#feature-support-differences}

This table describes **Machbase 9.0**. TRANSACTION tables have been available since 8.7. Time series extensions, direct file queries, and vector and hybrid search are available from 9.0 in the editions indicated.

| Item to check | Standard Edition | Cluster Edition |
|---|---|---|
| Main deployment structure | One DBMS server | Multiple nodes with separate roles |
| TRANSACTION tables | Supported | Not supported |
| Restore and Mount | Supported | Not supported |
| Time-series analysis SQL (time joins, SAMPLE BY, SUBSAMPLE) | Supported | Not supported |
| Direct file queries with DFQ (READ()) | Supported | Not supported |
| AI vector and hybrid search | Supported | Not supported |
| Capacity and processing expansion | Expand server resources and storage configuration | Expand distributed groups and node configuration |
| Failure recovery design | Backups, recovery procedures, and server operations | Node and group replication, state, connection handling, and recovery procedures |

Shared features such as LOG, TAG, LOOKUP, VOLATILE, ROLLUP, and Retention do not necessarily have identical DML, DDL, or operational restrictions. For complete support information, see [Edition Support](/dbms/reference/support-scope-constraints/edition/) and [Table Type Support](/dbms/reference/support-scope-constraints/table-types-type/).

### Selection Criteria {#selection-criteria}

1. List your required features. If you need TRANSACTION tables, Restore or Mount, time-series analysis SQL, DFQ, or AI vector search, check Standard Edition first. Cluster Edition does not provide these features. A deployment that requires them cannot also depend on Cluster Edition for horizontal scaling.
2. Run representative ingestion and queries. Use realistic data types, concurrent connections, query ranges, and retention periods to measure available capacity on one server.
3. Account for data growth and failure requirements. If you need distribution beyond one server, also consider Cluster's network, replication, and node-management costs.
4. Test failure scenarios. Monitoring nodes does not by itself guarantee uninterrupted recovery. Measure recovery time and verify application reconnection and retry behavior.

Changing Editions in production involves more than increasing the server count. First verify compatibility for your SQL and SDKs, data migration, backups, and recovery methods.

## Related Documentation {#related-documentation}

- [Storage and Execution Architecture](/dbms/architecture/storage/) explains the processing flow.
- [Installation, Deployment, and Upgrade](/dbms/operations/install/) describes deployment procedures.
- [Versions and Compatibility](/dbms/reference/support-scope-constraints/compatibility-version/) lists version-specific support.
- [Relational Business Models and Time-Series Models](/dbms/concepts/concepts/#differences-rdbms) explains data-model selection criteria.
