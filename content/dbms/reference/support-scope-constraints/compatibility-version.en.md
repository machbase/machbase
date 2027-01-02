---
type: dbms
title: "Version changes and discontinued features"
weight: 100
toc: true
description: "Find a migration path by feature name. Check whether support ended or an existing feature changed its behavior."
aliases:
  - /dbms-9.0/reference/support-scope-constraints/compatibility-version/
---

When planning a migration, first identify **tasks that require the old server**. For example, you need the original environment to preserve 8.5 STREAM definitions or export data from an 8.7 physical database. Keep the original installation home, configuration and a recoverable backup. Record the [current server build, edition and file format](/dbms/operations/install/validation-checklist/#version).

| Installed version | First checks |
|---|---|
| 8.5 | Review [features no longer supported from 8.7](#removed-features-870). If moving directly to 9.0, also check [features retired in 9.0](#removed-features-900). |
| 8.7 | [SQL and SDK behavior changes](#upgrade90) and [storage formats](#dbms-90-array-meta) |
| 9.0 | [Settings to revise and retired features](#removed-features-900) |

> **When migrating from 8.5 or 8.7 to 9.0**, account for different META versions in physical database files and backup images.
> Do not mount or restore old backups directly in 9.0.
> Follow the sequence [export on the old server → load into a separate database → compare results](/dbms/operations/install/upgrade/#storage-format-migration).

Use the [installation and data migration procedure](/dbms/operations/install/upgrade/) for checks before and after the transition.

{{< dbms_since >}}

Check compatibility before migrating from 8.5 or 8.7. Each unsupported badge identifies the first version without that feature.

## Migrate SQL and applications to 9.0 {#upgrade90}

{{< dbms_version_status "changed" "v9.0.0" >}}

Before migrating from 8.5 or 8.7, check write operations and input files. These changes can affect existing applications.

| Item | Earlier behavior or dependency | Action in 9.0 |
|---|---|---|
| [DDL](/dbms/tables/transaction/transaction/#ddl90) | DDL was restricted in explicit transactions in 8.7. | Earlier changes can commit before DDL execution. Separate DDL from DML and identify the stage that failed. |
| [TRUNCATE](/dbms/tables/transaction/transaction/#truncate-and-rollback) | In 8.7, a TRANSACTION table allowed rolling back removal of all rows. | In 9.0, TRUNCATE commits. For rollback support, use DELETE within an explicit transaction. |
| [SQL](/dbms/sql/syntax/#one-statement) | Sending multiple statements in one request | Send statements separately to avoid error 2850. |
| [DATETIME](/dbms/sql/functions/datetime/#iso90) | `.1` used for 1 ms | Auto-detection reads 100 ms. Supply the old format |
| ISO | Literal Z after local time | Remove Z for local values as Z means UTC |
| [READ](/dbms/files/read/read-options/#file90) | INTEGER, DATETIME, LONG | Check BOOLEAN, DATE, TIME mappings |
| [SQLSTATE](/dbms/reference/error-codes/#sqlstate) | Checking only 42000 and 23000 | Classify by the specific code or the first two characters. |
| [Multiple INNER JOINs](/dbms/sql/syntax/select-syntax/#inner-join-errors) | Using one error number for all join condition errors | Check [ERR-02393](/dbms/reference/error-codes/#join-future) for references to a later table. Distinguish it from ERR-02101, which indicates a missing required input. |

For new types, verify [Native 4.0.5 support on both server and SDK](/dbms/reference/support-scope-constraints/compatibility-xma-protocol/). Over a 4.0.4 connection in 8.7, exchange new date and time types as ISO strings. Quote column names TRUE and FALSE, as in `"TRUE"`. In Cluster, keep Brokers and Warehouses on the same version. Never open a database containing new types with an older version.

## Backward compatibility in 8.7.0 {#backward-compatibility-in-8-7-0}

{{< dbms_since "v8.7.0" >}}

### Client driver compatibility {#client-driver-compatibility}

| Server Version | 8.5 Client Driver | 8.7.0 Client Driver |
|-----------|:---------------------:|:---------------------:|
| 8.7.0 server | Limited compatibility | Full compatibility |
| 8.5 server | Full compatibility | Backward compatible |

- With an 8.5 client driver, some new features of an 8.7.0 server may be unavailable.
- Older server or driver combinations may return legacy or indeterminate nullable metadata. Applications that depend on this metadata must upgrade both the server and SDK to 8.7.0.
- Use a server running 8.7.0 for the CAST target types and length and precision options introduced in 8.7.0. Starting with this version, `CAST(array_expression AS TYPE[N])` can convert a whole numeric ARRAY while keeping the same number of elements. In Cluster Edition, all nodes must run the same version with CAST and ARRAY support. See the [CAST function](/dbms/sql/functions/functions-full/#cast) for syntax and conversion rules.
- The 8.7.0 server supports `CREATE INDEX IF NOT EXISTS`. When an index of that name exists in the same database under the same owner, its definition is preserved. After redeploying, recheck the columns and index type. Older servers do not accept this syntax. See [INDEX syntax](/dbms/sql/syntax/index-syntax/#create-index-if-not-exists) for details.
- 8.7.0 Standard Edition servers support positional and named bind parameters for NAME and BASETIME predicate values in TAG data UPDATE. Older servers may reject the same prepared UPDATE with `ERR-02190`. For predicate forms and SDK APIs, see [TAG Data UPDATE Bind Parameters](/dbms/sql/syntax/dml-syntax/tag-data-update-syntax/#tag-data-update-predicate-bind).
- BASE DISTANCE TAG statistics views on 8.7.0 servers expose axis columns with `*_DISTANCE` names and their original `DOUBLE`, `LONG`, or `ULONG` types. Legacy `*_TIME` names are not provided as aliases. Existing tables also use the new schema after a server restart. The BASE TIME TAG `*_TIME DATETIME` schema is unchanged. Update application SQL and result mappings using the conversion table in [Per-tag Statistics Views](/dbms/tables/tag/query-analysis/#tag-stat-axis-schema).
- In 8.7.0 Standard Edition, SELECT/JOIN plan improvements may change table scan order and unordered result order compared with older versions. Use `ORDER BY` when order matters. After upgrading, verify both results and execution plans using the procedure in [SELECT/JOIN Optimizer](/dbms/operations/tuning/performance-query-tuning/#select-join-optimizer).
- With multi-host URLs, the 8.7.0 JDBC driver tries the next host after a connection-stage I/O error. If an older driver terminates on certain socket errors at the first host, replace it with the 8.7.0 JDBC driver and check the URL and timeout settings in [Multi-host Connections](/dbms/connect/jdbc/#jdbc-multi-host).
- Version 8.7 introduced numeric ARRAYs and selected-column Append. For variable-length and large ARRAYs in 9.0, use a server and SDK with Native 4.0.5 or later. Upgrade all nodes together in Cluster Edition. See [Numeric ARRAY types](/dbms/sql/types/array/) and [Sparse ARRAY and selected-column Append APIs](/dbms/connect/data-input-load-export/array-append/) for SQL and API details.
- ARRAY columns support `ADD COLUMN` and `DROP COLUMN` in Standard Edition LOG, VOLATILE, LOOKUP, TRANSACTION, and TAG METADATA, and in Cluster Edition LOG tables. For differences in DEFAULT application to existing rows by table type, see [DDL Syntax](/dbms/sql/syntax/ddl-syntax/#add-column).
- Array positions start at 0. Subtract 1 only in SQL, sparse objects and element-level Append targets that used 1 for the first position. The stored elements already have the correct order. This rule is independent of [moving data between META versions](#dbms-90-array-meta).
- For feature differences by server/SDK combination, see [Server and SDK Compatibility](/dbms/reference/support-scope-constraints/compatibility-xma-protocol/).

<a id="removed-features-870"></a>

### Features removed in 8.7.0 {#features-removed-in-8-7-0}

{{< dbms_since "v8.5.0" >}} For settings and operational SQL used in 8.5, see the [configuration reference](/dbms-8.5/configuration/property/) and [system and session commands](/dbms-8.5/sql-reference/sys-session-manage/).

Machbase 8.7.0 does not provide the following features or interfaces. There is no compatibility layer for removed settings, SQL, or C APIs. Update configuration files, operational SQL, and applications before upgrading.

| 8.5 Feature or Interface | 8.7.0 Status | User Impact | Migration |
|--------------------------|------------|-------------|-----------|
| DB HTTP/REST (`/machbase`, `/machiot`, port 5657) | {{< dbms_version_status "unsupported" "v8.7.0" >}} | Existing HTTP query and Append requests are unavailable | Use SQLCLI, ODBC, JDBC, Python, Go, Node.js, or .NET SDKs |
| WebAdmin/MWA, static ClusterAdmin UI | {{< dbms_version_status "unsupported" "v8.7.0" >}} | Web UIs and associated startup scripts are unavailable | Use server and cluster command-line tools |
| STREAM SQL and catalogs | {{< dbms_version_status "unsupported" "v8.7.0" >}} | Cannot run registered STREAMs or check their status. | Use Fluentd or application jobs |
| Result Cache | {{< dbms_version_status "unsupported" "v8.7.0" >}} | Result cache settings, status queries, and flush commands are unavailable | Use indexes, ROLLUP, query optimization, or application caches |
| `machcli.h` and `MachCLI*()` | {{< dbms_version_status "unsupported" "v8.7.0" >}} | Existing C/C++ source and binaries cannot be used unchanged | Migrate to Machbase SQLCLI or ODBC |

#### Using the 8.5 interfaces {#using-the-8-5-interfaces}

The v8.5 archive contains procedures for [querying data over HTTP](/dbms-8.5/table-types/tag-tables/querying-data/), [appending data over HTTP](/dbms-8.5/table-types/tag-tables/inserting-data/), and [creating and deleting STREAM queries](/dbms-8.5/advanced-features/create-delete/). See the legacy [Result Cache properties](/dbms-8.5/configuration/property/#rs_cache_enable) and [catalog views](/dbms-8.5/configuration/virtual-table/#vrs_cache_list) when diagnosing an 8.5 system.

The following similarly named features remain supported.

| Retained Feature | Description |
|-----------|------|
| Machbase SQLCLI | The `SQL*` API in `<machbase_sqlcli.h>`. This API set is separate from ODBC. |
| ODBC, JDBC, and language SDKs | Supported drivers, including Python, Go, Node.js, and .NET, remain available. |
| PVO Cache | Caches reusable execution plans. The retired Result Cache served a different purpose. |
| Coordinator administration REST | Administration API, separate from data SQL REST. The Coordinator `/admin/` path remains available. |

#### Clean up configuration before upgrading {#clean-up-configuration-before-upgrading}

If any of the following properties remain in `machbase.conf` for 8.7.0, the server treats them as unknown properties and fails to start. Keep the original file for the old server and remove these keys **only from the copy for the new installation**.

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

If existing STREAM definitions are needed, record `V$STREAMS` and the associated SQL before stopping the 8.5 server. In 8.7.0, `SYS_STREAM_STMTS`, `V$STREAMS`, `V$HTTP_STATUS`, `V$RS_CACHE_LIST`, and `V$RS_CACHE_STAT` are not registered.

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

### DDL concurrency compatibility {#ddl-concurrency-compatibility}

Machbase 8.7.0 uses different DDL concurrency policies by edition.

| Edition | 8.7.0 Behavior | `DDL_LOCK_TIMEOUT` |
|---------|------------|--------------------|
| Standard | DDL on independent objects can run concurrently | Available. The default is `0` (NOWAIT). |
| Cluster | Retains the existing catalog-wide DDL policy | Not available |

In Standard Edition, conflicting DDL on the same or directly related objects returns `ERR-02031: Resource busy (<object>)` immediately by default. Deployment scripts that assume older waiting behavior must explicitly adopt an appropriate approach after upgrading.

- Set a bounded wait in the deployment session with `ALTER SESSION SET DDL_LOCK_TIMEOUT = seconds`.
- Apply bounded retries and wait intervals only to `ERR-02031`.
- Recheck object state before retrying. Do not retry `already exists`, privilege, or syntax errors.

For conflict relationships and configuration, see [DDL Concurrency and Locks](/dbms/sql/syntax/ddl-syntax/#ddl-concurrency).

### Backup file compatibility {#backup-file-compatibility}

This table covers restores **to 8.7.0**. For migration to 9.0, follow the [physical compatibility table](#dbms-90-array-meta). Offline recovery of an entire instance and read-only access through `MOUNT` use different version checks. Verify support for the exact procedure you intend to use.

| Backup Version | Restore in 8.7.0 | Notes |
|--------------|:-----------:|------|
| 8.5 backup | O | Check offline `machadmin -r` requirements for the exact patch. If the META major version differs, direct `MOUNT` on 8.7.0 is unavailable. The ordered ROLLUP exception below applies. |
| 8.7.0 backup | O | |
| 8.4 or earlier backup | △ | Depends on the version. Test before restoring. |
| Backup with ordered ROLLUPs from 8.5.13 or later in the 8.5 series or 8.7.3 or later in the 8.7 series | X | Restore in 8.7.3 or later ([ordered ROLLUP compatibility](#ordered-rollup-compatibility-873)) |


<a id="ordered-rollup-compatibility-873"></a>

## Ordered ROLLUP compatibility in 8.7.3 {#ordered-rollup-compatibility-in-8-7-3}

{{< dbms_since "v8.5.13" >}} {{< dbms_since "v8.7.3" >}}

- Composite FIRST/LAST and ordered EXTENSION ROLLUPs (`EXTENSION ORDER BY`) are supported from 8.7.3, and from 8.5.13 in the 8.5 line.
- Version 8.7.2 or earlier does not support opening a database with ordered ROLLUPs, using MOUNT on its backup or restoring it. Even if an older binary with matching metadata passes the version check, it may interpret ordered objects as ordinary EXT objects. To roll back, restore a backup from before you introduced ordered ROLLUPs.
- Upgrade a database with ordered ROLLUPs created in 8.5.13 to 8.7.3 or later.
- In Cluster Edition, run the same feature-supporting build on all brokers and warehouses.

See [older binaries and rollback](/dbms/tables/rollup/extension-rollup/#ordered-rollup-compatibility) for details.

<a id="checks-before-replacing-an-installation-ref"></a>

## Checks before replacing an installation {#checks-before-replacing-an-installation}

See the [upgrade procedure](/dbms/operations/install/upgrade/) for the order of operations and supported platforms. Some patches cannot interpret ordered ROLLUPs even when META matches. Preserve the source and test recovery on the exact patch and edition you intend to deploy.

## 9.0 CAST and character set conversion {#9-0-cast-and-character-set-conversion}

{{< dbms_version_status "changed" "v9.0.0" >}}

| Item | 9.0 behavior and what to check when migrating |
|---|---|
| VARCHAR or CHAR CAST on valid UTF-8 | Keep complete characters within the byte limit. If even one character will not fit, the result is a genuine empty value. |
| BLOB/BINARY→character CAST | UTF-8 decoding instead of HEX. Invalid UTF-8 and U+0000 are errors |
| character→BLOB/BINARY CAST | HEX input is interpreted as before. Use TEXT_TO_BLOB to encode ordinary text. |
| CHAR | Remains an alias of VARCHAR with no space padding |
| CAST TEXT/CLOB/BLOB/JSON | The existing 32,767-byte output limit is kept |
| BLOB_TO_TEXT / TEXT_TO_BLOB | A charset argument is required, and the output maximum is 64 MiB |
| number↔DATETIME | Preserves epoch nanoseconds and the reserved NULL value of -1. |

Update application queries that compare or store the earlier HEX output of CAST. For non-UTF-8 input, specify the character set with BLOB_TO_TEXT. To obtain a HEX string for a small value, use TO_HEX explicitly. Use the driver’s binary or stream API to receive the entire binary value.

To bind and receive genuine empty values, use a server and driver that support protocol 4.0.5. Existing NULL semantics for empty SQL literals and legacy empty-string binds still apply. In Cluster, use the same version with function support on every node.

See [CAST](/dbms/sql/functions/functions-full/#cast) and [encoding functions](/dbms/sql/functions/functions-full/#blob_to_text).

<a id="retention-start-at-compatibility"></a>

## Initial retention schedule in 9.0 {#initial-retention-schedule-in-9-0}

{{< dbms_since "v9.0.0" >}}

DBMS 9.0 lets you specify START AT in ADD RETENTION for each table and persists both the initial reference time and the next scheduled time. This requires a metadata upgrade. Older engines that lack support for this metadata cannot run the upgraded database. Before upgrading, check your original backup and the supported upgrade and restore paths.

Existing jobs keep the previous behavior, with START_TIME and NEXT_RUN_TIME both NULL. The new feature does not assign an arbitrary start time to an existing job. A new assignment that omits START AT also keeps the existing initial wait, repetition, and error retry behavior.

In Cluster, all nodes must run the same version with support for the new syntax, metadata and schedule propagation. Physical restore preserves the stored schedule. If runs are overdue, it executes one catch-up run and resumes the original cycle. MOUNT still checks metadata compatibility and leaves the retention worker inactive. Existing logical RESTORE restrictions continue to apply.

See [Input syntax](/dbms/sql/syntax/retention-syntax/#retention-start-at-syntax) and [Managing retention policies](/dbms/operations/admin/policy-data-retention/#retention-start-at).

If the schedule metadata is incomplete or the reference and scheduled times are inconsistent, loading fails with an error. There is no automatic fallback to the old behavior. Resolve the cause of the upgrade error, then retry with the same supported engine. Never add or edit internal metadata columns directly or try to recover by opening the database with an older engine.

## Physical data and ARRAY compatibility in DBMS 9.0 {#dbms-90-array-meta}

{{< dbms_version_status "changed" "v9.0.0" >}}

| Family | Protocol | Standard META | Cluster META |
|---|---:|---:|---:|
| 8.5 / 8.5-cl | 4.0.2 | 12.0, 13.0 or 14.0 by patch | 13.0 or 14.0 by patch |
| 8.7 | 4.0.4 | 17.0 | 17.0 |
| 9.0 | 4.0.5 | 19.0 | 18.0 |

In the 8.5 series, patches with the same protocol can have different META versions. The table gives representative examples. In your installation, compare `BINARY_META_MAJOR_VERSION` and `BINARY_META_MINOR_VERSION` with `FILE_META_MAJOR_VERSION` and `FILE_META_MINOR_VERSION` in `V$VERSION`.

| Distribution | META |
|---|---|
| 8.5.0~8.5.2 | 12.0 |
| 8.5.3~8.5.9 | 13.0 |
| 8.5.10~8.5.14 | 14.0 |
| 8.5.0-cl~8.5.2-cl | 13.0 |
| 8.5.3-cl~8.5.4-cl | 14.0 |

In 9.0, starting a database, mounting a backup with MOUNT and performing a physical restore all require both major and minor META versions to match between server and data. Version 8.7 uses `17.0`. Version 9.0 uses `19.0` for Standard and `18.0` for Cluster. The server rejects direct use of 8.5 or 8.7 physical files in 9.0 because of the version mismatch. Plan a logical export and reload, and verify the process in a dedicated environment. Existing small dense ARRAY values with matching META remain readable.

In 9.0, even existing `TYPE[N]` columns can store 0 through N elements. Applications that require exactly N elements should validate length before writing. Change result bindings and schema checks that assume INTEGER for `ARRAY_LENGTH()` to LONG.

When the storage format changes, follow the [logical export and reload procedure](/dbms/operations/install/upgrade/#storage-format-migration) independently of the META version number.

## Support ending in 9.0.0 {#removed-features-900}

For a direct migration from 8.5, also check [items unsupported since 8.7.0](#removed-features-870). Save the original files separately and review the `machbase.conf` file for 9.0. Remove the four metadata and SQLite settings and the three TRANSACTION settings listed below before startup because 9.0 does not recognize them. It accepts `COLLECTOR_TIMEOUT_SEC` for compatibility but ignores its value.

| Earlier interface | Support status | Migration |
| --- | --- | --- |
| Collector (`machcollector`, `machcollectord`, `machcollectoradmin`, `machregex`) | {{< dbms_version_status "unsupported" "v9.0.0" >}} | Record sources, parsing rules and destinations on the previous server. Move ingestion to an application or a supported loader. |
| `SYS_COLLECTORS`, `SYS_COLLECTORMANAGERS` | {{< dbms_version_status "unsupported" "v9.0.0" >}} | Before replacing the server, export the definitions and revise any monitoring SQL that queries either catalog. |
| `META_SYNCHRONOUS`, `META_JOURNAL_MODE`, `SQLITE_TRACE_FAILURE`, `SQLITE_LONG_TERM_INTERVAL` | {{< dbms_version_status "unsupported" "v9.0.0" >}} | Remove the old metadata and SQLite settings from the new configuration. |
| `TRANSACTION_BUSY_TIMEOUT_MS`, `TRANSACTION_SYNCHRONOUS`, `TRANSACTION_JOURNAL_MODE` | {{< dbms_version_status "unsupported" "v9.0.0" >}} | Remove the 8.7 settings. Update ALTER SESSION statements and V$SESSION queries that use TRANSACTION_BUSY_TIMEOUT_MS. |

{{< dbms_version_status "unsupported" "v9.0.0" >}} In 8.5 and 8.7, `COLLECTOR_TIMEOUT_SEC` set the Collector timeout (default 30 seconds). Version 9.0 still accepts the key for configuration compatibility and shows it in `V$PROPERTY`, but ignores the value.

In 9.0, `QUERY_TIMEOUT` limits the duration of a query, including DML lock waits. `DDL_LOCK_TIMEOUT` controls DDL waits in Standard Edition. Both use seconds. Do not copy the old millisecond value directly.

[Properties no longer supported in 9.0.0](/dbms/reference/configuration/configuration/#removed-properties-900) · [Catalog changes in 9.0.0](/dbms/reference/system-catalog/virtual/#removed-catalogs-900)

## Load compatibility in 9.0 Standard {#load-compatibility}

In 9.0 Standard, the existing positional `INSERT ... SELECT` still works. Use [COPY TO FILE](/dbms/files/export/) to export query results. For exports from an older server, use that version’s tools. [VALIDATE](/dbms/sql/syntax/validate/), BY NAME and ON ERROR IGNORE are optional. [New TRANSACTION tables](/dbms/tables/transaction/table-structure-schema/#empty-values) preserve zero-length values. Upgrading alone leaves the existing storage format unchanged.

## 9.0 Standard · Instance-wide stages {#stage-global}

{{< dbms_version_status "changed" "v9.0.0" >}}

This compares earlier development builds with global stages. QP catalog format 4 cannot open or restore older-format databases or backups directly. [Migrate into a separate new database](/dbms/stage/restore/#format).

The former DATABASE_ID (LONG) identified the logical database in M$SYS_STAGES and M$SYS_STAGE_GRANTS. Both omit it now. [Join on STAGE_ID](/dbms/reference/system-catalog/meta/#stage-grants). DROP STAGE still preserves External files. Internal CASCADE deletes real files.

### LIST STAGE {#old-list}

{{< dbms_version_status "unsupported" "v9.0.0" >}}

Former example (now a syntax error) · `LIST STAGE SYS.PLC_DATA PREFIX 'part-' AFTER 'part-01.csv' LIMIT 100;`

The original listing returned files recursively in path order, default 1,000 and maximum 10,000. Use recursion for that scope. LIKE treats % and _ as wildcards. [One-level browsing and pagination](/dbms/stage/listing/#next-page)

```sql
SELECT RELATIVE_PATH, SIZE_BYTES, LAST_MODIFIED, VERSION
FROM READ('@SYS.PLC_DATA/', 'stage.recursive=true')
WHERE ENTRY_TYPE = 'FILE' AND RELATIVE_PATH LIKE 'part-%'
  AND RELATIVE_PATH > 'part-01.csv'
ORDER BY RELATIVE_PATH LIMIT 100;
```

### INCLUDING STAGES {#old-restore}

{{< dbms_version_status "unsupported" "v9.0.0" >}}

Previously `RESTORE DATABASE D FROM DISK = '/backup/d' INCLUDING STAGES;` enabled otherwise disabled restored stages. The option now raises a syntax error. Omit it and check current instance grants and definitions.

Logical restores retain the instance’s current stages and grants. Full restores start with empty personal and Internal storage and disabled External stages. Preserve files separately. Mounts block file access. [Restore checklist](/dbms/stage/restore/#verify)

## STAGE · PUT / GET {#stage-transfer}

{{< dbms_since "v9.0.0" >}} Standard Edition

Use a transfer-capable Standard server and client. CMI 4.0.5 alone does not indicate support. [Login negotiation and errors](/dbms/stage/transfer-errors/#support)

## DISK / S3 · 9.0 Standard {#backup-format}

{{< dbms_version_status "unsupported" "v9.0.0" >}}

Earlier images cannot be opened or converted by the new engine. Keep the full and parent increments with the old server, recover using the final path once and [migrate logically before a fresh full backup](/dbms/backup/migration/).

{{< dbms_version_status "changed" "v9.0.0" >}}

For single-DB scripts that mounted the output of `BACKUP DATABASE INTO DISK = 'old_full';`, add the default database name. Earlier LOG range-to-incremental workflows are rejected too. Keep prior Cluster DISK behavior separate from unified Standard backups.

```sql
BACKUP DATABASE MACHBASEDB INTO DISK = '/backup/default/new_full';
```

[MOUNT DATABASE](/dbms/backup/mount/) · [MOUNT TABLE](/dbms/backup/mount-table/) · Use only database or table images.
