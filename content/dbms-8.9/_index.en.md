---
type: docs
title: 'Machbase DBMS 8.9 Manual'
weight: 30
toc: true
---

This manual covers installation, table-type usage, application development, operations, security,
and reference information for Machbase 8.9.

If you are new to Machbase, work through the SQL exercises in Chapter 1, then learn data models
and storage and operational principles in Chapter 2. For system design, review table selection
in Chapter 4 before moving to the relevant table chapter. For exact syntax or feature support,
use Chapter 19.

## Manual Structure

| Chapter | Title | Scope |
|----|------|------|
| 1 | [Getting Started](./getting-started/) | Overview, connection checks, quick start, basic commands |
| 2 | [Core Concepts](./core-concepts/) | Table types, time model, data reduction, retention policies, editions |
| 3 | [Installation, Deployment, and Upgrade](./installation-deployment-upgrade/) | Preparation, Standard Edition, Cluster Edition, upgrade |
| 4 | [Table Type Selection and Schema Design](./data-modeling-table-design/) | Type decisions, schema, mutation policy, and patterns |
| 5 | [TAG Table Usage](./tag-table-usage/) | TAG structure, metadata, input, query, correction, operations |
| 6 | [ROLLUP for TAG Tables](./tag-rollup-usage/) | ROLLUP design, creation, query, rebuild, operations, performance tuning |
| 7 | [LOG Table Usage](./log-table-usage/) | LOG structure, input, and text search |
| 8 | [TRANSACTION Table Usage](./rdb-table-usage/) | TRANSACTION schema, DML, transactions, JOIN, backup and recovery |
| 9 | [LOOKUP Table Usage](./lookup-table-usage/) | Reference data, primary keys, JSON, predicate DML, and joins |
| 10 | [VOLATILE Table Usage](./volatile-table-usage/) | Memory tables, UPSERT, state cache, restart and data loss |
| 11 | [AI Vector Search and GraphRAG](./ai-search-graphrag/) | Vector and hybrid search, recursive SQL, evidence-based answers |
| 12 | [DFQ (DIRECT FILE QUERY)](./dfq/) | Direct queries of local and remote files, format options, raw extraction |
| 13 | [Time-Series Analysis SQL](./time-series-sql/) | Time joins, latest values, sampling, window aggregates, provenance |
| 14 | [Development and Application Integration](./development-tools-integration/) | Integration methods, common concepts, language-specific SDKs/APIs |
| 15 | [Performance Tuning](./performance-tuning/) | Query, ingestion, and cache tuning |
| 16 | [Operations, Configuration, and Recovery](./operations-configuration-recovery/) | Server management, backup, Cluster operations |
| 17 | [Accounts, Privileges, and Access Control](./security-access-control/) | Accounts, privileges, AUTH KEY, access control |
| 18 | [Troubleshooting](./troubleshooting/) | Diagnostics and resolution |
| 19 | [Reference](./reference/) | SQL syntax, functions, configuration, system catalogs |
