---
type: docs
title: '19.3.5 Search Index State and IVF Memory'
weight: 80
toc: true
aliases:
  - /dbms-8.9/reference/system-catalog/search-indexes/
---

{{< dbms_since "v8.9.0" >}}

Read-only views for inspecting the search indexes and IVF resources of the Standard Edition.

## V$TEXT_INDEXES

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

## V$VECTOR_INDEXES

Returns the state of HNSW and IVF indexes. BM25 and B-tree indexes are not included.

| Column | Type | Meaning |
|---|---|---|
| DATABASE_ID | LONG | Database ID |
| DATABASE_NAME | VARCHAR | Database name |
| USER_ID | INT | Owner ID |
| TABLE_ID | LONG | Table ID |
| TABLE_NAME | VARCHAR | Table name |
| COLUMN_NAME | VARCHAR | The target column |
| INDEX_ID | LONG | Index ID |
| INDEX_NAME | VARCHAR | Index name |
| STATE | VARCHAR | The BUILDING/READY/REBUILDING/FAILED state |
| METRIC | VARCHAR | The distance method |
| DIMENSIONS | INT | The vector dimension |
| PRECISION | VARCHAR | The index storage precision |
| COMMITTED_SEQ | LONG | The committed change sequence |
| INDEXED_SEQ | LONG | The change sequence the index has applied |
| PENDING_VECTOR_ROWS | LONG | The number of currently existing non-NULL vector rows not yet applied |
| PENDING_VECTOR_BYTES | LONG | The FLOAT32 source byte count of the unapplied vectors |
| SEGMENT_COUNT | LONG | The segment count |
| REGISTERED_FILE_BYTES | LONG | The total logical size, in bytes, of the files registered in the manifest |
| MEMORY_BYTES | LONG | The currently measured memory, in bytes, attributed to the index |
| DISK_BYTES | LONG | The total length, in bytes, of the owned files. NULL when attribution is unknown and it cannot be computed |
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

### Interpreting the State

- Even in READY state, later changes can produce unapplied rows. The sequence difference is not
  the number of unapplied rows.
- The IVF BUILD_PHASE is WAITING/PREPARE/SAMPLE/TRAIN/CREATE/WRITE/SEAL/VERIFY/PUBLISH; it is
  IDLE when no build is running, FAILED on failure, and DISABLED on a MOUNT.
- PROCESSED_ROWS is not an overall cumulative progress figure. TRAIN keeps the value from SAMPLE,
  and it is reset to 0 before WRITE begins. It is 0 in WAITING, IDLE, FAILED, and DISABLED. The
  IVF progress phases do not apply to HNSW.
- REGISTERED_FILE_BYTES sums each registered file once. DISK_BYTES can also include temporary and
  leftover files. Neither is a count of allocated disk blocks or the device's total usage.
- MEMORY_BYTES is not RSS. IVF's PEAK_BYTES is not the sum of per-task maxima but the peak
  concurrent use of memory attributed to the index. A REBUILD of the same index does not reset
  it.
- A MOUNT does not modify the backup source. When the index files cannot be used, check the
  diagnostic state and the reason the Exact path was taken, and do not run a REBUILD on a MOUNT.

<a id="ivf-memory"></a>

## V$VECTOR_IVF_MEMORY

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

OWNER_COUNT can exceed the SEARCH concurrent-acceptance limit of 8, because allocations from
finished tasks remain. Do not read the reserved amount and the actual usage as the same value.
There is shared cost not attributed to any per-index measurement, so the sum of the per-index
figures can differ from the global total as well.

## Query Privileges and the Observation Point

The index state views show the objects you have privileges to query, and SYS sees the full list.
They read the committed diagnostic state as of the query, not a past snapshot or an uncommitted
state of a user transaction. They do not guarantee a single-point snapshot across several files,
and entries undergoing a DROP or an exclusive DDL may be excluded from the result. A diagnostic
query does not change any index setting.

- [IVF memory setting](../../configuration/configuration/#vector_ivf_memory_limit)
- [Creating and altering a search index](../../sql/syntax/index-syntax/#transaction-search-indexes)
