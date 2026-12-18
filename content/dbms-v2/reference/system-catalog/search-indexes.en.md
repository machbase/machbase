---
type: dbms-v2
title: "V$TEXT_INDEXES and vector index status"
weight: 80
toc: true
original: /dbms/reference/system-catalog/search-indexes/
description: "If a new document is missing from BM25 or vector search results, check the published generation, pending rows, and IVF memory usage."
nextstep: ai-search/operations
---

If newly added maintenance documents fail to appear in search results, identify the search method first. Regular SQL indexes and search indexes have separate catalogs.

{{< dbms_since "v9.0.0" >}}

The following diagnostic views are available in **Standard Edition**. Check that you have the required search features and privileges first.

| Symptom to investigate | View to use | First values to inspect |
|---|---|---|
| A new paragraph is missing from BM25 results. | [V$TEXT_INDEXES](#vtext_indexes) | `STATE` and the `ACTIVE_GENERATION` published for search |
| An inserted vector is absent from the candidates. | [V$VECTOR_INDEXES](#vvector_indexes) | `INDEX_TYPE`, `PENDING_VECTOR_ROWS` and errors |
| IVF work waits or runs out of memory. | [V$VECTOR_IVF_MEMORY](#ivf-memory) | `LIMIT_BYTES`, `RESERVED_BYTES` and `RETIRED_BYTES` for each pool |
| A primary key or UNIQUE index appears to be missing. | [M$SYS_INDEXES](/dbms-v2/reference/system-catalog/meta/#msys_indexes) | Key type and [column order](/dbms-v2/reference/system-catalog/meta/#msys_index_columns) |

First check the database, owner, table and index names. Even when an index is ready, the query conditions and search mode may call for exact comparison of all candidates. See [Execution plans and actual search](/dbms-v2/ai-search/operations/).

## V$TEXT_INDEXES {#vtext_indexes}

Returns the state of BM25 indexes. Plain B-tree indexes are not included.

| Column | Type | Meaning |
|---|---|---|
| DATABASE_ID / TABLE_ID / INDEX_ID | LONG | Database, table, and index ID |
| USER_ID | INTEGER | Owner ID |
| DATABASE_NAME / TABLE_NAME / COLUMN_NAME / INDEX_NAME | VARCHAR | Object names |
| STATE | VARCHAR | BUILDING/READY/REBUILDING/FAILED |
| ANALYZER | VARCHAR | The text analyzer |
| ACTIVE_GENERATION | LONG | The published search generation. 0 means no generation has been published yet |
| BUILD_GENERATION | LONG | The generation being built |
| ERROR_CODE | INTEGER | The build error code. 0 means no error |
| LAST_ERROR | VARCHAR | The error message, up to 1024 bytes |

```sql
SELECT TABLE_NAME,INDEX_NAME,STATE,ANALYZER,ACTIVE_GENERATION,
 BUILD_GENERATION,ERROR_CODE,LAST_ERROR FROM V$TEXT_INDEXES;
```

| State | Check next |
|---|---|
| 0 rows | Verify that a search index exists, that you are in the correct database and that you can query the table. Ordinary KEYWORD and B-tree indexes do not appear here. |
| `BUILDING` | If `ACTIVE_GENERATION` is 0, no generation has been published yet. |
| `REBUILDING` | Distinguish the generation available to queries from the one being built. |
| `FAILED` | Record `ERROR_CODE` and `LAST_ERROR`, then use [Search troubleshooting](/dbms-v2/ai-search/troubleshooting/) to identify the cause. |
| `READY` | Also check the actual search expression, analyzer and set of accessible documents. |

## V$VECTOR_INDEXES {#vvector_indexes}

Returns the state of HNSW and IVF indexes. BM25 and B-tree indexes are not included.

| Column | Type | Meaning |
|---|---|---|
| DATABASE_ID | LONG | Database ID |
| DATABASE_NAME | VARCHAR | Database name |
| USER_ID | INT | Owner ID |
| TABLE_ID | LONG | Table ID |
| TABLE_NAME | VARCHAR | Table |
| COLUMN_NAME | VARCHAR | The target column |
| INDEX_ID | LONG | Index ID |
| INDEX_NAME | VARCHAR | Index name |
| STATE | VARCHAR | The BUILDING/READY/REBUILDING/FAILED state |
| METRIC | VARCHAR | The distance method |
| DIMENSIONS | INT | The vector dimension |
| PRECISION | VARCHAR | The index storage precision |
| COMMITTED_SEQ | LONG | The committed change sequence |
| INDEXED_SEQ | LONG | The change sequence the index has applied |
| PENDING_VECTOR_ROWS | LONG | Existing non-NULL vector rows the index has yet to apply |
| PENDING_VECTOR_BYTES | LONG | Size in bytes of the original FLOAT32 vectors awaiting indexing |
| SEGMENT_COUNT | LONG | The segment count |
| REGISTERED_FILE_BYTES | LONG | The total logical size, in bytes, of the files registered in the manifest |
| MEMORY_BYTES | LONG | The currently measured memory, in bytes, attributed to the index |
| DISK_BYTES | LONG | Total length of files owned by this index in bytes. NULL if ownership cannot be determined. |
| ACTIVE_GENERATION | LONG | The generation published to search |
| BUILD_GENERATION | LONG | The generation being built |
| ERROR_CODE | INT | The build error code. 0 means no error |
| LAST_ERROR | VARCHAR | Information about the most recent build error, up to 1024 bytes |
| INDEX_TYPE | VARCHAR | HNSW or IVF |
| LIST_COUNT | INT | The IVF list count |
| PROBE_COUNT | INT | The number of IVF lists probed |
| BUILD_PHASE | VARCHAR | The IVF build phase |
| PROCESSED_ROWS | LONG | The number of rows processed in IVF's current source traversal |
| PEAK_BYTES | LONG | The peak concurrent use, in bytes, of memory attributed to IVF. 0 for HNSW |

```sql
SELECT TABLE_NAME,INDEX_NAME,INDEX_TYPE,STATE,BUILD_PHASE,PROCESSED_ROWS,
 COMMITTED_SEQ,INDEXED_SEQ,PENDING_VECTOR_ROWS,MEMORY_BYTES,PEAK_BYTES
FROM V$VECTOR_INDEXES;
```

### Interpreting the state {#interpreting-the-state}

The following example shows a possible result for the vector index in the [maintenance document search exercise](/dbms-v2/cookbook/hybrid-search/).

| INDEX_TYPE | STATE | BUILD_PHASE | PROCESSED_ROWS | COMMITTED_SEQ | INDEXED_SEQ | PENDING_VECTOR_ROWS |
|---|---|---|---:|---:|---:|---:|
| IVF | READY | IDLE | 0 | 5 | 5 | 0 |

`PROCESSED_ROWS` is 0 because no build is running. It does not count the stored documents. The change sequence numbers match, and 0 vector rows are pending. Documents with NULL vectors do not count as pending, so a [document you find through text search](/dbms-v2/cookbook/hybrid-search/) may be absent from vector results.

- Even in READY state, later changes can produce unapplied rows. The sequence difference is not the number of unapplied rows.
- The IVF BUILD_PHASE can progress through WAITING/PREPARE/SAMPLE/TRAIN/CREATE/WRITE/SEAL/VERIFY/PUBLISH. It shows IDLE with no active build, FAILED on failure and DISABLED on a MOUNT.
- PROCESSED_ROWS is not an overall cumulative progress figure. TRAIN keeps the value from SAMPLE, and it is reset to 0 before WRITE begins. It is 0 in WAITING, IDLE, FAILED, and DISABLED. The IVF progress phases do not apply to HNSW.
- REGISTERED_FILE_BYTES sums each registered file once. DISK_BYTES can also include temporary and leftover files. Neither is a count of allocated disk blocks or the device's total usage.
- MEMORY_BYTES is not RSS. IVF's PEAK_BYTES is not the sum of per-task maxima but the peak concurrent use of memory attributed to the index. A REBUILD of the same index does not reset it.
- A MOUNT does not modify the backup source. When the index files cannot be used, check the diagnostic state and the reason the Exact path was taken, and do not run a REBUILD on a MOUNT.

<a id="ivf-memory"></a>

## V$VECTOR_IVF_MEMORY {#vvector_ivf_memory}

Returns the memory state for each of the TOTAL, BUILD, CACHE, and SEARCH pools.

| Column | Type | Meaning |
|---|---|---|
| POOL | VARCHAR | The pool name |
| LIMIT_BYTES | LONG | The pool's budget, in bytes |
| MEMORY_BYTES | LONG | The currently measured actual memory, in bytes |
| PEAK_BYTES | LONG | The maximum measured actual memory, in bytes |
| OWNER_COUNT | LONG | The number of memory-owning objects, including leftover allocations |
| ACTIVE_COUNT | LONG | The number of active SEARCH reservations. For BUILD and CACHE, the number of owning objects before retirement |
| RESERVED_BYTES | LONG | The memory, in bytes, held by accepted reservations and finished tasks |
| RETIRED_BYTES | LONG | The memory, in bytes, still held after a task has ended |

```sql
SELECT POOL,LIMIT_BYTES,MEMORY_BYTES,PEAK_BYTES,OWNER_COUNT,ACTIVE_COUNT,
 RESERVED_BYTES,RETIRED_BYTES FROM V$VECTOR_IVF_MEMORY;
```

With the default limits, `TOTAL` is 1 GiB, `BUILD` is 512 MiB, and `CACHE` and `SEARCH` are 256 MiB each. `TOTAL` already covers the three pools. Adding them to it again counts the limit twice.

- If a new search has to wait, check `ACTIVE_COUNT` and `RESERVED_BYTES` for `SEARCH` first.
- If space remains tight after an operation finishes, check `RETIRED_BYTES` and verify that result cursors and transactions have closed.
- Peak usage, `PEAK_BYTES`, alone cannot tell you how much memory is available for the next operation.

OWNER_COUNT can exceed the SEARCH concurrency limit of 8 because allocations may remain after a task finishes. Check reserved memory and actual usage separately. Shared costs may have no per-index attribution, so individual index figures need not add up to the global total.

## Query privileges and when status is measured {#query-privileges-and-when-status-is-measured}

The index status views show objects you can query. SYS sees the full list. The views report committed diagnostic state at query time, independent of older snapshots and uncommitted changes in a user transaction. They offer no single snapshot across files and can omit entries undergoing a DROP or exclusive DDL. Reading them leaves index settings unchanged.

- [IVF memory setting](/dbms-v2/reference/configuration/configuration/#vector_ivf_memory_limit)
- [Creating and altering a search index](/dbms-v2/sql/syntax/index-syntax/#transaction-search-indexes-ref)
