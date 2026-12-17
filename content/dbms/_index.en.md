---
type: docs
title: 'Machbase DBMS Unified Manual'
weight: 30
toc: true
aliases:
  - /dbms-9.0/
---

This manual covers installation, table usage, application development, operations, security, and
SQL for Machbase DBMS 8.5, 8.7, and 9.0.

If you are new to Machbase, work through the SQL exercises in Chapter 1, then learn data models
and storage and operational principles in Chapter 2. For system design, review table selection
in Chapter 4 before moving to the relevant table chapter. For exact syntax or feature support,
use Chapter 20.

## Read the Version Badges

The default baseline is 8.5.0. A chapter or page badge identifies the baseline for its main topic. A badge alongside a specific feature or exercise gives its version requirement.

The 8.5.0 tag includes features already available before 8.5. Later tags give the minimum supported version for that feature.

| Badge | First supported version in this manual | Examples |
|---|---|---|
| {{< dbms_since "v8.5.0" >}} | 8.5.0 or earlier | [TAG tables](./tag-table-usage/overview-use-criteria/), [LOG tables](./log-table-usage/overview-use-criteria/) |
| {{< dbms_since "v8.7.0" >}} | 8.7.0 | [Numeric ARRAYs](./reference/sql/types/array/), [AUTO_INCREMENT for LOOKUP and VOLATILE](./reference/sql/syntax/auto-increment-syntax/) |
| {{< dbms_since "v9.0.0" >}} | 9.0.0 | [TEXT window partition keys](./reference/sql/syntax/window-function-over-syntax/#text-partition), [Extract JPEG and PNG images from MCAP](./dfq/formats/mcap/#mcap-images), [Export and restore numeric arrays](./dfe/types/#numeric-arrays), [Multi-file READ](./dfq/multiple-files/#input-methods), [S3 Parquet prefixes](./dfq/remote-read/s3/#s3-parquet-prefix), [Vector Search](./ai-search-graphrag/), [Data types](./reference/sql/types/), [Time zones](./time-series-sql/time-zones/), [DDL in transactions](./rdb-table-usage/transaction/#ddl90), [9.0 migration](./reference/support-scope-constraints/compatibility-version/#upgrade90) |

An unsupported badge gives the first version that no longer provides an item. Earlier instructions remain available for installations that still use it.

- {{< dbms_version_status "unsupported" "v8.7.0" >}} [DB HTTP/REST, WebAdmin, STREAM, Result Cache, MachCLI](./reference/support-scope-constraints/compatibility-version/#removed-features-870)
- {{< dbms_version_status "unsupported" "v9.0.0" >}} [Collector and legacy storage settings](./reference/support-scope-constraints/compatibility-version/#removed-features-900)

Check the minimum patch version and edition before running examples. See [Version and Compatibility](./reference/support-scope-constraints/compatibility-version/) and the [8.5 archive](../dbms-8.5/).

## Manual Structure

| Chapter | Title | Scope | Baseline |
|----|------|------|---|
| 1 | [Getting Started](./getting-started/) | Overview, connection checks, quick start, basic commands | {{< dbms_since >}} |
| 2 | [Core Concepts](./core-concepts/) | Table types, time model, data reduction, retention policies, editions | {{< dbms_since >}} |
| 3 | [Installation, Deployment, and Upgrade](./installation-deployment-upgrade/) | Preparation, Standard Edition, Cluster Edition, upgrade | {{< dbms_since >}} |
| 4 | [Table Type Selection and Schema Design](./data-modeling-table-design/) | Type decisions, schema, mutation policy, and patterns | {{< dbms_since >}} |
| 5 | [TAG Table Usage](./tag-table-usage/) | TAG structure, metadata, input, query, correction, operations | {{< dbms_since >}} |
| 6 | [ROLLUP for TAG Tables](./tag-rollup-usage/) | ROLLUP design, creation, query, rebuild, operations, performance tuning | {{< dbms_since >}} |
| 7 | [LOG Table Usage](./log-table-usage/) | LOG structure, input, and text search | {{< dbms_since >}} |
| 8 | [TRANSACTION Table Usage](./rdb-table-usage/) | TRANSACTION schema, DML, transactions, JOIN, backup and recovery | {{< dbms_since "v8.7.0" >}} |
| 9 | [LOOKUP Table Usage](./lookup-table-usage/) | Reference data, primary keys, JSON, predicate DML, and joins | {{< dbms_since >}} |
| 10 | [VOLATILE Table Usage](./volatile-table-usage/) | Memory tables, UPSERT, state cache, restart and data loss | {{< dbms_since >}} |
| 11 | [AI Vector Search and GraphRAG](./ai-search-graphrag/) | Vector and hybrid search, recursive SQL, evidence-based answers | {{< dbms_since "v9.0.0" >}} |
| 12 | [DFQ (DIRECT FILE QUERY)](./dfq/) | Direct queries of local and remote files, format options, raw extraction | {{< dbms_since "v9.0.0" >}} |
| 13 | [DFE(DIRECT FILE EXPORT)](./dfe/) | Export query results to local files, S3 or HTTPS with COPY | {{< dbms_since "v9.0.0" >}} |
| 14 | [Time-Series Analysis SQL](./time-series-sql/) | Time joins, latest values, sampling, window aggregates, provenance | {{< dbms_since "v9.0.0" >}} |
| 15 | [Development and Application Integration](./development-tools-integration/) | Integration methods, common concepts, language-specific SDKs/APIs | {{< dbms_since >}} |
| 16 | [Performance Tuning](./performance-tuning/) | Query, ingestion, and cache tuning | {{< dbms_since >}} |
| 17 | [Operations, Configuration, and Recovery](./operations-configuration-recovery/) | Server management, backup, Cluster operations | {{< dbms_since >}} |
| 18 | [Accounts, Privileges, and Access Control](./security-access-control/) | Accounts, privileges, AUTH KEY, access control | {{< dbms_since >}} |
| 19 | [Troubleshooting](./troubleshooting/) | Diagnostics and resolution | {{< dbms_since >}} |
| 20 | [Reference](./reference/) | SQL syntax, functions, configuration, system catalogs | {{< dbms_since >}} |
