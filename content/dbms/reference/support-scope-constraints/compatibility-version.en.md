---
type: docs
title: '20.6.10 Version and Compatibility'
weight: 100
toc: true
aliases:
  - /dbms-9.0/reference/support-scope-constraints/compatibility-version/
---

{{< dbms_since >}}

Check compatibility before migrating from 8.5 or 8.7. Each unsupported badge identifies the first version without that feature.

## Migrate SQL and applications to 9.0 {#upgrade90}

{{< dbms_version_status "changed" "v9.0.0" >}}

Before migrating from 8.5 or 8.7, check write operations and input files. These changes can affect
existing applications.

| Area | Earlier behavior or dependency | Action in 9.0 |
|---|---|---|
| [DDL](../../../rdb-table-usage/transaction/#ddl90) | Rejected in a transaction | Separate DDL because prior changes commit |
| [SQL](../../sql/syntax/#one-statement) | Multiple statements per request | Split requests to avoid 2850 |
| [DATETIME](../../sql/functions/datetime/#iso90) | `.1` used for 1 ms | Auto-detection reads 100 ms. Supply the old format |
| ISO | Literal Z after local time | Remove Z for local values as Z means UTC |
| [READ](../../../dfq/read-options/#file90) | INTEGER, DATETIME, LONG | Check BOOLEAN, DATE, TIME mappings |
| [SQLSTATE](../../error-codes/#sqlstate) | Only 42000 and 23000 checked | Use specific codes or the first two characters |

Use the 9.0 server and SDK together for Native 4.0.5. Exchange new date and time types as ISO
strings on 8.7 connections using 4.0.4. Quote existing column names such as `"TRUE"` or `"FALSE"`.
Keep Broker and Warehouse versions aligned. Do not reopen a database containing new types with older
binaries.

## 8.7.0 Backward Compatibility

{{< dbms_since "v8.7.0" >}}

### Client Driver Compatibility

| Server Version | 8.5 Client Driver | 8.7.0 Client Driver |
|-----------|:---------------------:|:---------------------:|
| 8.7.0 server | Limited compatibility | Full compatibility |
| 8.5 server | Full compatibility | Backward compatible |

- With an 8.5 client driver, some new features of an 8.7.0 server may be unavailable.
- Older server or driver combinations may return legacy or indeterminate nullable metadata.
  Applications that depend on this metadata must upgrade both the server and SDK
  to 8.7.0.
- SQL using all CAST target types and length/precision options requires an 8.7.0 server.
  Conversion of an entire numeric ARRAY to another type with the same cardinality through
  `CAST(array_expression AS TYPE[N])` is also available from this version. In Cluster Edition,
  all nodes must run the same version with CAST and ARRAY support. For syntax and conversion rules,
  see the [CAST Function](/dbms/reference/sql/functions/functions-full/#cast).
- 8.7.0 servers support `CREATE INDEX IF NOT EXISTS`. If the same index name already exists for
  the same database and owner, it succeeds while retaining the existing definition. Verify actual
  index mappings after repeated deployments. Older servers do not support this syntax. For details,
  see [INDEX Syntax](/dbms/reference/sql/syntax/index-syntax/#create-index-if-not-exists).

- 8.7.0 Standard Edition servers support positional and named bind parameters for NAME and
  BASETIME predicate values in TAG data UPDATE. Older servers may reject the same prepared
  UPDATE with `ERR-02190`. For predicate forms and SDK APIs, see
  [TAG Data UPDATE Bind Parameters](/dbms/reference/sql/syntax/dml-syntax/tag-data-update-syntax/#tag-data-update-predicate-bind).

- BASE DISTANCE TAG statistics views on 8.7.0 servers expose axis columns with `*_DISTANCE` names
  and their original `DOUBLE`, `LONG`, or `ULONG` types. Legacy `*_TIME` names are not provided
  as aliases. Existing tables also use the new schema after a server restart. The BASE TIME TAG
  `*_TIME DATETIME` schema is unchanged. Update application SQL and result mappings using the
  conversion table in [Per-tag Statistics Views](/dbms/tag-table-usage/query-analysis/#tag-stat-axis-schema).

- In 8.7.0 Standard Edition, SELECT/JOIN plan improvements may change table scan order and
  unordered result order compared with older versions. Use `ORDER BY` when order matters.
  After upgrading, verify both results and execution plans using the procedure in
  [SELECT/JOIN Optimizer](/dbms/performance-tuning/performance-query-tuning/#select-join-optimizer).
- With multi-host URLs, the 8.7.0 JDBC driver tries the next host after a connection-stage I/O
  error. If an older driver terminates on certain socket errors at the first host, replace it
  with the 8.7.0 JDBC driver and check the URL and timeout settings in
  [Multi-host Connections](/dbms/development-tools-integration/jdbc/#jdbc-multi-host).

- Machbase DBMS 8.7.0 supports fixed-length numeric ARRAYs and selected-column Append. Variable-length and large ARRAYs in 9.0 require Native 4.0.5 or later on both endpoints. Applications
  using ARRAYs must pair a DBMS 8.7.0 server with an SDK build containing the feature. Upgrade
  all Cluster Edition nodes together. For SQL and API details, see
  [Numeric ARRAY Types](/dbms/reference/sql/types/array/) and
  [Sparse ARRAY and Selected-column Append APIs](/dbms/development-tools-integration/data-input-load-export/array-append/).

- ARRAY columns support `ADD COLUMN` and `DROP COLUMN` in Standard Edition LOG, VOLATILE, LOOKUP,
  TRANSACTION, and TAG METADATA, and in Cluster Edition LOG tables. For differences in DEFAULT
  application to existing rows by table type, see
  [DDL Syntax](/dbms/reference/sql/syntax/ddl-syntax/#add-column).

- Public ARRAY positions are 0-based. Code using the initial 1-based ARRAY SQL, sparse objects,
  or indexed Append targets must decrement each position by one. Stored ARRAY data and dense
  element order are unchanged, so data migration is unnecessary.
- For feature differences by server/SDK combination, see [Server and SDK Compatibility](../compatibility-xma-protocol/).

<a id="removed-features-870"></a>

### Features Removed in 8.7.0

{{< dbms_since "v8.5.0" >}} These features remain relevant to 8.5 installations. See the [8.5 configuration reference](../../../../dbms-8.5/configuration/property/) and the [8.5 system and session commands](../../../../dbms-8.5/sql-reference/sys-session-manage/) for the legacy settings and SQL.

Machbase 8.7.0 does not provide the following features or interfaces. There is no compatibility
layer for removed settings, SQL, or C APIs. Update configuration files, operational SQL, and
applications before upgrading.

| 8.5 Feature or Interface | 8.7.0 Status | User Impact | Migration |
|--------------------------|------------|-------------|-----------|
| DB HTTP/REST (`/machbase`, `/machiot`, port 5657) | {{< dbms_version_status "unsupported" "v8.7.0" >}} | Existing HTTP query and Append requests are unavailable | Use SQLCLI, ODBC, JDBC, Python, Go, Node.js, or .NET SDKs |
| WebAdmin/MWA, static ClusterAdmin UI | {{< dbms_version_status "unsupported" "v8.7.0" >}} | Web UIs and associated startup scripts are unavailable | Use server and cluster command-line tools |
| STREAM SQL and catalogs | {{< dbms_version_status "unsupported" "v8.7.0" >}} | Registered STREAMs cannot run or expose status | Use Fluentd or application jobs |
| Result Cache | {{< dbms_version_status "unsupported" "v8.7.0" >}} | Result cache settings, status queries, and flush commands are unavailable | Use indexes, ROLLUP, query optimization, or application caches |
| `machcli.h` and `MachCLI*()` | {{< dbms_version_status "unsupported" "v8.7.0" >}} | Existing C/C++ source and binaries cannot be used unchanged | Migrate to Machbase SQLCLI or ODBC |

#### Using the 8.5 Interfaces

The v8.5 archive contains procedures for [querying data over HTTP](../../../../dbms-8.5/table-types/tag-tables/querying-data/),
[appending data over HTTP](../../../../dbms-8.5/table-types/tag-tables/inserting-data/), and
[creating and deleting STREAM queries](../../../../dbms-8.5/advanced-features/create-delete/).
See the legacy [Result Cache properties](../../../../dbms-8.5/configuration/property/#rs_cache_enable) and
[catalog views](../../../../dbms-8.5/configuration/virtual-table/#vrs_cache_list) when diagnosing an 8.5 system.

The following similarly named features remain supported.

| Retained Feature | Description |
|-----------|------|
| Machbase SQLCLI | `SQL*` APIs in `<machbase_sqlcli.h>`. This API set is separate from ODBC. |
| ODBC, JDBC, and language SDKs | Supported drivers, including Python, Go, Node.js, and .NET, remain available. |
| MachEngine API | Existing `Mach*` APIs remain available. |
| PVO Cache | Reuses execution plan objects; it is distinct from the removed Result Cache. |
| Coordinator administration REST | Administration API, separate from data SQL REST. The Coordinator `/admin/` path remains available. |

#### Clean Up Configuration Before Upgrading

If the following properties remain in the 8.7.0 `machbase.conf`, they are treated as unknown
properties and prevent server startup. Remove them all before replacing the binaries.

```text
HTTP_AUTH
HTTP_ENABLE
HTTP_MAX_MEM
HTTP_PORT_NO
RS_CACHE_APPROXIMATE_RESULT_ENABLE
RS_CACHE_ENABLE
RS_CACHE_MAX_MEMORY_PER_QUERY
RS_CACHE_MAX_MEMORY_SIZE
RS_CACHE_MAX_RECORD_PER_QUERY
RS_CACHE_TIME_BOUND_MSEC
STREAM_THREAD_COUNT
STREAM_WAIT_MS
```

If existing STREAM definitions are needed, record `V$STREAMS` and the associated SQL before
stopping the 8.5 server. In 8.7.0, `SYS_STREAM_STMTS`, `V$STREAMS`, `V$HTTP_STATUS`,
`V$RS_CACHE_LIST`, and `V$RS_CACHE_STAT` are not registered.

After upgrading, verify that each query below returns `0`.

```sql
SELECT COUNT(*) AS removed_property_count
FROM V$PROPERTY
WHERE NAME IN (
    'HTTP_AUTH', 'HTTP_ENABLE', 'HTTP_MAX_MEM', 'HTTP_PORT_NO',
    'RS_CACHE_APPROXIMATE_RESULT_ENABLE', 'RS_CACHE_ENABLE',
    'RS_CACHE_MAX_MEMORY_PER_QUERY', 'RS_CACHE_MAX_MEMORY_SIZE',
    'RS_CACHE_MAX_RECORD_PER_QUERY', 'RS_CACHE_TIME_BOUND_MSEC',
    'STREAM_THREAD_COUNT', 'STREAM_WAIT_MS'
);

SELECT COUNT(*) AS removed_table_count
FROM V$TABLES
WHERE NAME IN (
    'SYS_STREAM_STMTS', 'V$HTTP_STATUS', 'V$RS_CACHE_LIST',
    'V$RS_CACHE_STAT', 'V$STREAMS'
);
```

### DDL Concurrency Compatibility

Machbase 8.7.0 uses different DDL concurrency policies by edition.

| Edition | 8.7.0 Behavior | `DDL_LOCK_TIMEOUT` |
|---------|------------|--------------------|
| Standard | DDL on independent objects can run concurrently | Available. Default: `0` (NOWAIT) |
| Cluster | Retains the existing catalog-wide DDL policy | Not available |

In Standard Edition, conflicting DDL on the same or directly related objects returns
`ERR-02031: Resource busy (<object>)` immediately by default. Deployment scripts that assume
older waiting behavior must explicitly adopt an appropriate approach after upgrading.

- Set a bounded wait in the deployment session with `ALTER SESSION SET DDL_LOCK_TIMEOUT = seconds`.
- Apply bounded retries and wait intervals only to `ERR-02031`.
- Recheck object state before retrying. Do not retry `already exists`, privilege, or syntax errors.

For conflict relationships and configuration, see
[DDL Concurrency and Locks](/dbms/reference/sql/syntax/ddl-syntax/#ddl-concurrency).


### Backup File Compatibility

| Backup Version | Restore in 8.7.0 | Notes |
|--------------|:-----------:|------|
| 8.5 backup | O | Use `MOUNT` or `machadmin -r` |
| 8.7.0 backup | O | |
| 8.4 or earlier backup | △ | Version-dependent; testing required |
| 8.5.13+ or 8.7.3+ backup with ordered ROLLUPs | X | Restore in 8.7.3 or later ([ordered ROLLUP compatibility](#ordered-rollup-compatibility-873)) |


<a id="ordered-rollup-compatibility-873"></a>

## Ordered ROLLUP Compatibility in 8.7.3

{{< dbms_since "v8.5.13" >}} {{< dbms_since "v8.7.3" >}}

- Composite FIRST/LAST and ordered EXTENSION ROLLUPs (`EXTENSION ORDER BY`) are supported from 8.7.3,
  and from 8.5.13 in the 8.5 line.
- Opening, MOUNTing, or restoring a database or backup that contains ordered ROLLUPs with 8.7.2 or
  earlier is unsupported. An older binary with the same metadata version may pass the version check
  and interpret ordered objects as existing EXTs. To roll back, restore a backup taken before
  introducing ordered ROLLUPs.
- Upgrade a database with ordered ROLLUPs created in 8.5.13 to 8.7.3 or later.
- In Cluster Edition, run the same feature-supporting build on all brokers and warehouses.

See [older binaries and rollback](/dbms/tag-rollup-usage/extension-rollup/#ordered-rollup-compatibility)
for details.

## Canonical Upgrade Reference

For execution order, supported platforms, and prechecks, see
[Upgrade](../../../installation-deployment-upgrade/upgrade/). This page maintains SQL, server, and
client compatibility facts only.

## 9.0 CAST and Character Set Conversion

{{< dbms_version_status "changed" "v9.0.0" >}}

| Item | 9.0 behavior and what to check when migrating |
|---|---|
| VARCHAR/CHAR CAST of valid UTF-8 | Preserved up to a complete character boundary within the byte length. If not even one character fits, the result is genuinely empty |
| BLOB/BINARY→character CAST | UTF-8 decoding instead of HEX. Invalid UTF-8 and U+0000 are errors |
| character→BLOB/BINARY CAST | The existing HEX input interpretation is kept. Use TEXT_TO_BLOB for ordinary character encoding |
| CHAR | Remains an alias of VARCHAR with no space padding |
| CAST TEXT/CLOB/BLOB/JSON | The existing 32,767-byte output limit is kept |
| BLOB_TO_TEXT / TEXT_TO_BLOB | A charset argument is required, and the output maximum is 64 MiB |
| number↔DATETIME | Epoch nanoseconds and the reserved NULL value of -1 are kept |

An application that compared and stored the previous HEX CAST results must change its queries. For
a non-UTF-8 source, specify the character set with BLOB_TO_TEXT, and when you need a HEX string
for a small value, use an explicit TO_HEX. Handle receiving whole binaries through the driver's
binary or stream API.

Use a server and driver that support protocol 4.0.5 for genuinely empty binds and results. This is
not a feature that changes the NULL meaning of SQL empty literals and existing empty-string binds
wholesale. Build a Cluster from nodes of the same version that support the functions.

See [CAST](../../sql/functions/functions-full/#cast) and
[the encoding functions](/dbms/reference/sql/functions/functions-full/#blob_to_text).

<a id="retention-start-at-compatibility"></a>

## 9.0 Retention First-Run Time

{{< dbms_since "v9.0.0" >}}

DBMS 9.0 lets you specify START AT on a per-table ADD RETENTION and persists the first reference
time and the next scheduled time. This requires a meta upgrade that stores the schedule
information, and an upgraded DB cannot run on an older engine that does not support that meta.
Confirm a backup of the source and the supported upgrade and restore paths beforehand.

Existing jobs keep the previous behavior, with START_TIME and NEXT_RUN_TIME both NULL.
The new feature does not assign an arbitrary start time to an existing job. A new assignment that
omits START AT also keeps the existing initial wait, repetition, and error retry behavior.

Build a Cluster from nodes of the same version that support the new syntax, meta, and schedule
propagation. A physical restore keeps the stored schedule, runs the missed occurrence once, and
then returns to the original period. The meta compatibility check on a MOUNT, the fact that the
retention worker does not run there, and the existing logical RESTORE restrictions all remain.

See [the input syntax](../../sql/syntax/retention-syntax/#retention-start-at-syntax) and
[retention policy operations](/dbms/operations-configuration-recovery/policy-data-retention/#retention-start-at).

If the schedule meta is incomplete, or the reference and scheduled times do not agree, the load is
rejected as an error; it never falls back silently to the previous behavior. Resolve the cause of
an upgrade error and retry with the same supported engine. If you add or modify the internal meta
columns yourself, do not try to recover by opening the DB with an older engine.

## Physical Data and ARRAY Compatibility in DBMS 9.0 {#dbms-90-array-meta}

{{< dbms_version_status "changed" "v9.0.0" >}}

| Family | Protocol | Standard META | Cluster META |
|---|---:|---:|---:|
| 8.5 / 8.5-cl | 4.0.2 | 14.0 | 14.0 |
| 8.7 | 4.0.4 | 17.0 | 17.0 |
| 9.0 | 4.0.5 | 19.0 | 18.0 |

Starting the DB, mounting a backup, and performing a physical RESTORE all require that the META
major and minor match between the server and the data. The physical data and backups of 8.7 are
rejected in 9.0 as a version mismatch.
Prepare a logical data export and reload in your upgrade plan and verify it in a dedicated
environment.
Existing small dense ARRAY values of the same META can be read.

In 9.0, an existing `TYPE[N]` column can also store 0 to N elements. An application that requires
exactly N elements must check the length before storing. Change result bindings and schema checks
that fixed `ARRAY_LENGTH()` as INTEGER to LONG.

When the storage format changes, follow the [logical export and reload procedure](../../../installation-deployment-upgrade/upgrade/#storage-format-migration).

## Support ending in 9.0.0 {#removed-features-900}

For a direct upgrade from 8.5, also review the [8.7.0 removals](#removed-features-870).

| Earlier interface | Support status | Migration |
| --- | --- | --- |
| Collector (`machcollector`, `machcollectord`, `machcollectoradmin`, `machregex`) | {{< dbms_version_status "unsupported" "v9.0.0" >}} | Record sources, parsing rules and destinations on the previous server. Move ingestion to an application or a supported loader. |
| `SYS_COLLECTORS`, `SYS_COLLECTORMANAGERS` | {{< dbms_version_status "unsupported" "v9.0.0" >}} | Export the definitions before replacing the server. Remove queries against these catalogs from monitoring. |
| `META_SYNCHRONOUS`, `META_JOURNAL_MODE`, `SQLITE_TRACE_FAILURE`, `SQLITE_LONG_TERM_INTERVAL` | {{< dbms_version_status "unsupported" "v9.0.0" >}} | Remove the old metadata and SQLite settings from the new configuration. |
| `TRANSACTION_BUSY_TIMEOUT_MS`, `TRANSACTION_SYNCHRONOUS`, `TRANSACTION_JOURNAL_MODE` | {{< dbms_version_status "unsupported" "v9.0.0" >}} | Remove the 8.7 settings. Update ALTER SESSION statements and V$SESSION queries that use TRANSACTION_BUSY_TIMEOUT_MS. |

{{< dbms_version_status "unsupported" "v9.0.0" >}} 9.0 accepts `COLLECTOR_TIMEOUT_SEC` in `machbase.conf` for compatibility and still lists it in `V$PROPERTY`. Its value has no effect. In 8.5 and 8.7 it set the Collector timeout in seconds (default 30).

In 9.0, `QUERY_TIMEOUT` limits the duration of a query, including DML lock waits. `DDL_LOCK_TIMEOUT` controls DDL waits in Standard Edition. Both use seconds. Do not copy the old millisecond value directly.

[Properties no longer supported in 9.0.0](../../configuration/configuration/#removed-properties-900) · [Catalog changes in 9.0.0](../../system-catalog/virtual/#removed-catalogs-900)

## Load compatibility in 9.0 Standard {#load-compatibility}

Existing positional INSERT SELECT and COPY TO FILE remain available.
[VALIDATE](../../sql/syntax/validate/), BY NAME and ON ERROR IGNORE are optional.
[New TRANSACTION tables](../../../rdb-table-usage/table-structure-schema/#empty-values) preserve zero-length values.
Upgrades retain existing storage formats.
