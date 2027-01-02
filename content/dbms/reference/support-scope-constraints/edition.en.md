---
type: dbms
title: "Feature support by edition"
weight: 10
toc: true
description: "Choose the tables you need, then decide how to operate the system and which edition to use."
aliases:
  - /dbms-9.0/reference/support-scope-constraints/edition/
---

{{< dbms_since >}}

Before choosing an edition, list **the SQL and recovery procedures your service requires**. The ability to create a table does not guarantee support for every query or administrative operation on it.

| Operational need | What to check first |
|---|---|
| Store motor history and repeatedly query per-minute statistics | Consider time-based TAG tables and basic [ROLLUP](/dbms/reference/support-scope-constraints/rollup/) in both editions. |
| Correct inaccurate readings within a specified time range | [TAG data UPDATE](/dbms/reference/support-scope-constraints/tag-data-update/) in Standard from 8.7 |
| Commit or roll back work order and inventory changes together | [TRANSACTION tables](/dbms/reference/support-scope-constraints/rdb/) in Standard from 8.7 |
| Find measurements at alarm times with a time-based JOIN or analyze server files with SQL | [Time-series JOINs](/dbms/query/joins/) and [READ](/dbms/files/read/) in 9.0 Standard |
| Distribute time-series data across multiple storage groups | Check [Cluster node roles](/dbms/architecture/cluster/) together with the restrictions below. |

**Standard** processes data on a single server. If you use [Express](/dbms/operations/license/), check the license limits for storage and memory separately from the feature matrix. **Cluster** distributes storage and processing across nodes with different roles. Start with [Check your server](/dbms/operations/install/validation-checklist/#version) and read `EDITION` for the actual connection target.

## Feature comparison {#feature-comparison}

| Feature | Standard | Cluster | Notes |
|------|:--------:|:-------:|------|
| **Table Types** | | | |
| TAG tables | O | O | |
| LOG tables | O | O | |
| LOOKUP tables | O | O | |
| TRANSACTION tables | O | X | {{< dbms_since "v8.7.0" >}} Standard only |
| VOLATILE tables | O | O | Reload in-memory rows after restart. In Cluster, check the scope on each node. |
| **Data Management** | | | |
| UPDATE on TAG measurements | O | X | From 8.7. Both a tag selection and a BASETIME condition are required. |
| ROLLUP (basic) | O | O | |
| Custom ROLLUP | O | X | Not supported in Cluster Edition |
| ROLLUP_REBUILD | O | X | Not supported in Cluster Edition |
| **Backup and Recovery** | | | |
| Multiple logical databases | O | X | {{< dbms_since "v8.7.0" >}} No per-database quotas for CPU, memory or disk space |
| BACKUP DATABASE | O | O | |
| [DISK + S3](/dbms/backup/) · MOUNT TABLE · BACKUP POLICY | O | X | 9.0 Standard unified backups |
| BACKUP TABLE | O | O | |
| MOUNT DATABASE | O | X | Not supported in Cluster Edition |
| UMOUNT DATABASE | O | X | Not supported in Cluster Edition |
| machadmin -r restore | O | X | Offline instance restore |
| RESTORE DATABASE | O | X | Restore a supported single logical database image from 8.7 onward. |
| **9.0 Analysis and Search** | | | |
| Time-series analysis SQL (time JOIN, LATEST ON, SAMPLE BY, SUBSAMPLE, WITH SOURCE) | O | X | Not supported in Cluster Edition |
| [STAGE · File sharing and management](/dbms/stage/storage/#changes) | O | X | Names are unique per owner across the instance. Operations depend on storage. |
| DFQ direct file query (`READ()`) | O | X | Requires input accessible to the database server. |
| `VALIDATE` and `COPY ... FROM FILE` | O | X | Verify permission to read the source and insert into the target table. |
| `COPY (SELECT ...) TO FILE` | O | X | Check the privileges for the input query and output location. |
| VECTOR type with vector, keyword, and Hybrid search | O | X | Not supported in Cluster Edition. Uses TRANSACTION tables |
| Recursive SQL (`WITH RECURSIVE`) | O | X | Not supported in Cluster Edition |
| **Scalability and HA** | | | |
| Horizontal scaling | X | O | Scale by adding Warehouse nodes |
| HA (high availability) | X | O | Broker/Warehouse redundancy |
| AUTH KEY authentication | O | O | From 8.5.3 in Standard and 8.5.0 in Cluster. Check supported signature schemes for each driver. |

## Cluster Edition constraints {#cluster-edition-constraints}

Although the table marks `BACKUP` as supported in both editions, `MOUNT` and `machadmin -r` are specific to Standard. Distinguish [Cluster node recovery](/dbms/troubleshooting/cluster/) from [restoring a Standard image](/dbms/reference/support-scope-constraints/backup-mount/).

- If **business changes** across multiple statements must commit or roll back together, use a TRANSACTION table in Standard or a separate business database. This transaction model does not apply to LOG or TAG tables in Cluster.
- **VOLATILE table** rows reside in the memory of the node that stored them. Check which rows are visible when the application changes Brokers or request routes, and verify the [reload procedure](/dbms/tables/volatile/operations-lifecycle/) after a restart.
- Cluster does not support attaching and detaching backups with **MOUNT and UMOUNT**.
- Creating a **Custom ROLLUP** and running **ROLLUP_REBUILD** require Standard.
- Among **time-series SQL** features, time-based JOINs, `LATEST ON`, `SAMPLE BY`, `SUBSAMPLE` and provenance syntax are available only in Standard Edition.
- For **file queries**, only Standard supports direct access to server files with `READ()`.
- For **document search**, use the VECTOR type and BM25, HNSW and IVF indexes on TRANSACTION tables in Standard. LOG word searches use a separate [KEYWORD index](/dbms/sql/syntax/search-esearch-regexp-syntax/).
- In Machbase 9.0 Standard Edition, the anchor and recursive term can read only TRANSACTION tables. A subsequent nonrecursive CTE or the final SELECT can join the result to TAG, LOG, LOOKUP and VOLATILE tables.

## Choosing an edition {#choosing-an-edition}

| Requirement | Recommended Edition |
|-----------|-------------|
| Workload within one server's throughput and storage capacity | Standard Edition |
| Workload requiring horizontal scaling beyond one server | Cluster Edition |
| Survive a node failure using a replication group | Cluster Edition. Verify replication and application reconnection and retry behavior separately. |
| TRANSACTION tables or MOUNT | Standard Edition |
| Real-time ingestion exceeds one server's capacity and requires more nodes | Cluster Edition |
