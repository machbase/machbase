---
type: dbms
title: "Feature support and limits"
weight: 80
toc: true
description: "Check the server version, edition, target table, and client to determine which features you can use."
aliases:
  - /dbms/reference/support-scope-constraints/limitations-functions/
  - /dbms-9.0/reference/support-scope-constraints/
  - /dbms-9.0/reference/support-scope-constraints/limitations-functions/
---

**Support** tells you which versions, editions and table types provide a feature.
**Constraints** describe the conditions for using it in a supported environment. For example,
whether a backup can be mounted depends on the scope selected when it was created.

{{< dbms-path "Order of checks" "[Server version](/dbms/release-notes/)" "[Edition](/dbms/reference/support-scope-constraints/edition/)" "[Table](/dbms/reference/support-scope-constraints/table-types-type/)" "[SDK](/dbms/connect/sdk-support-scope/)" >}}

{{< dbms_since >}}

When you see a feature marked as supported, check **which server, table and operation the entry covers**. Granting more privileges cannot enable an operation the edition or table type does not support.

| What you need to check | Start here | Next decision |
|---|---|---|
| Move data and applications from 8.5 or 8.7 to 9.0 | [Storage and META](#upgrade-check) | Check physical file compatibility and [SDK compatibility](/dbms/reference/support-scope-constraints/compatibility-xma-protocol/) separately. |
| Correct an erroneous TAG measurement | [Edition](/dbms/reference/support-scope-constraints/edition/) | Check the [tag, time range and SET targets](/dbms/reference/support-scope-constraints/tag-data-update/), then consider [rebuilding aggregates](/dbms/reference/support-scope-constraints/rollup/). |
| Queries work but inserts or changes are rejected | [Support by table type](/dbms/reference/support-scope-constraints/table-types-type/) | If the operation is supported, check [current database and object privileges](/dbms/reference/support-scope-constraints/privileges/). |
| Open historical data temporarily for comparison | [Backup image types](/dbms/reference/support-scope-constraints/backup-mount/#image-type) | Choose a read-only mount or service restore to match the task. |

### Where to start a migration {#upgrade-check}

For example, an 8.7 client may connect to a 9.0 server, but that server cannot open an 8.7 physical backup. Compare [formats by version](/dbms/reference/support-scope-constraints/compatibility-version/#dbms-90-array-meta), then plan a [logical export and reload](/dbms/operations/install/upgrade/#storage-format-migration).

## Pages {#pages}

| Page | Contents |
|--------|------|
| [Features by edition](/dbms/reference/support-scope-constraints/edition/) | Compare features in Standard and Cluster. |
| [Feature Support by Table Type](/dbms/reference/support-scope-constraints/table-types-type/) | TAG / LOG / LOOKUP / VOLATILE / TRANSACTION support |
| [Feature Support by SDK](/dbms/connect/sdk-support-scope/) | JDBC, Python, Go, .NET, and Node.js support |
| [ROLLUP support](/dbms/reference/support-scope-constraints/rollup/) | ROLLUP support by edition and table type |
| [Backup/Mount Support](/dbms/reference/support-scope-constraints/backup-mount/) | BACKUP / MOUNT support by edition |
| [Feature Support by Privilege](/dbms/reference/support-scope-constraints/privileges/) | Database and table privileges |
| [TRANSACTION Feature Support](/dbms/reference/support-scope-constraints/rdb/) | TRANSACTION table SQL support and constraints |
| [Version and Compatibility](/dbms/reference/support-scope-constraints/compatibility-version/) | Retired features, syntax changes and storage compatibility |
| [Server and SDK Compatibility](/dbms/reference/support-scope-constraints/compatibility-xma-protocol/) | Feature support by server/SDK version combination |
| [LOOKUP SQL/JSON Support](/dbms/reference/support-scope-constraints/lookup-sql-json/) | LOOKUP table SQL/JSON support and constraints |
| [TAG Data UPDATE Support](/dbms/reference/support-scope-constraints/tag-data-update/) | TAG UPDATE predicates and target columns |

If support is unclear, record the installed server and driver versions, edition and table type together. For diagnosis by feature, see [Troubleshooting](/dbms/troubleshooting/).

## Notation {#notation}

<a id="ai-vector-search-and-recursive-cte-ref"></a>

Support tables in this section use the following symbols.

| Symbol | Meaning |
|:----:|------|
| O | Supported for the targets and conditions in the table. Check each other table type or edition separately. |
| X | Not supported |
| △ | Conditional support. Read the notes and detailed restrictions for that table. |

For example, even though LOG supports `DELETE`, it deletes a contiguous range starting with the oldest row. An ordinary `WHERE` condition cannot delete just one selected row for a specific device.


## AI vector search and recursive CTE {#ai-vector-search-and-recursive-cte}

{{< dbms_since "v9.0.0" >}}

Vector, BM25 and Hybrid search use TRANSACTION tables in Standard Edition. In Machbase 9.0 Standard Edition, the anchor and recursive term can read only TRANSACTION tables. A subsequent nonrecursive CTE or the final SELECT can join the result to TAG, LOG, LOOKUP and VOLATILE tables.

- [Search methods and supported conditions](/dbms/ai-search/getting-started/)
- [Recursive CTE support scope](/dbms/sql/syntax/cte-syntax/#recursive-cte)
- [VECTOR integration per language](/dbms/ai-search/application-integration/)
