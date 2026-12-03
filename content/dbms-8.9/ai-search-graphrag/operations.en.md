---
type: docs
title: '11.9 Operations and Performance Management'
weight: 90
toc: true
---

How changes become visible to search, read consistency, resource management, and recovery
procedures for putting search and relationship traversal into a service.

## When Changes Become Visible to Search

INSERT, UPDATE, DELETE, and search on a TRANSACTION table follow the transaction lifetime.
Uncommitted changes in the same session are visible to that session, and they appear to other
connections in a new read snapshot after COMMIT.

How changes are applied differs by index type.

- For a BM25 index in READY state, DML changes are part of the same transaction as the source.
  Only the initial build and REBUILD are background work.
- For HNSW and IVF, writing to the physical files is background work. Search still checks the
  unapplied changes in the same snapshot together with the current rows, so you do not need to
  call REBUILD after every COMMIT.

Call `WAIT` and `REBUILD` outside a user transaction.

### When You Change the Body Text

Producing vectors is the application's job. Changing the body does not make the DB generate a
new sentence vector, so you must store a new vector produced by the same model along with the
new body.

To replace a whole document, build the new chunk embeddings first, then proceed in this order.

1. `BEGIN`
2. DELETE the existing chunks for that tenant and doc_id
3. INSERT all the new chunks
4. `COMMIT`

The replace code in 11.3 follows this flow.

### Wait Limit for Lock Contention

The default `TRANSACTION_BUSY_TIMEOUT_MS=0` returns busy immediately instead of waiting. To wait
until the lock is released, specify `-1`. A value set in the local conf can override this
default. When a connection needs a positive wait limit, set it as follows.

```sql
ALTER SESSION SET TRANSACTION_BUSY_TIMEOUT_MS=5000;
```

A client response timeout and the server transaction busy timeout are different values. Even if
you did not receive a write response, do not assume the server rolled back; check whether the
change actually landed using a unique ID or a business key, then retry.

## Search State and Performance

### Check the State First

```sql
SELECT TABLE_NAME,INDEX_NAME,STATE,ERROR_CODE,LAST_ERROR
FROM V$TEXT_INDEXES WHERE TABLE_NAME='M89_DOCS';
SELECT TABLE_NAME,INDEX_NAME,INDEX_TYPE,STATE,BUILD_PHASE,
 PROCESSED_ROWS,PENDING_VECTOR_ROWS,LIST_COUNT,PROBE_COUNT,MEMORY_BYTES,PEAK_BYTES
FROM V$VECTOR_INDEXES WHERE TABLE_NAME='M89_DOCS';
SELECT POOL,LIMIT_BYTES,MEMORY_BYTES,PEAK_BYTES,OWNER_COUNT,ACTIVE_COUNT,
 RESERVED_BYTES,RETIRED_BYTES FROM V$VECTOR_IVF_MEMORY;
```

- `STATE` is READY, BUILDING, REBUILDING, or FAILED. Read it together with the error code and
  message.
- `PENDING_VECTOR_ROWS` is the **number of vector rows** waiting to be written to the physical
  index. It is not a file count.
- Pending rows can appear again if ingestion continues after the index becomes READY.

| Index | Creation options and defaults | How to change |
|---|---|---|
| BM25 | ANALYZER='CJK_EN' or 'KO_EN' | Changing the analyzer means creating a new index |
| HNSW | DISTANCE=COSINE, M=16(2~64), EF_CONSTRUCTION=200(M~4096), EF_SEARCH=100(1~10000), STORAGE_PRECISION=FLOAT32/FLOAT16 | Fixed options require recreation |
| IVF | DISTANCE=COSINE, LISTS automatic, PROBES=min(32, actual LISTS) | Only PROBES can be changed dynamically with SET |

```sql
ALTER INDEX M89_DOCS_VECTOR WAIT TIMEOUT 120;
ALTER INDEX M89_DOCS_VECTOR SET PROBES=2;
ALTER INDEX M89_DOCS_VECTOR REBUILD;
ALTER INDEX M89_DOCS_VECTOR WAIT TIMEOUT 120;
```

The default wait for `WAIT` is 60 seconds, and `TIMEOUT 0` checks the current state without
waiting. The build is not canceled when the wait expires, so check **acceptance** and
**completion** of a REBUILD separately.

`CREATE INDEX IF NOT EXISTS` leaves the existing definition alone when the name matches. It does
not verify that the new request's distance function or properties match the existing index, so
check which definition is actually in effect in the management views.

The index options have the following constraints.

- FLOAT16 in HNSW is an internal index representation. The source VECTOR column stays FLOAT32.
- The automatic IVF `LISTS` value is computed as `min(1024,ceil(sqrt(vector row count)))` and
  then fitted to the memory budget. That does not mean an explicit `LISTS` is capped at 1024,
  and an explicit value is never silently lowered because resources are short.
- `PROBES` ranges from 1 to the actual `LISTS`, and changing it does not require a REBUILD.
- There is no syntax for changing `LISTS` or HNSW's `M` and `EF` with `ALTER ... SET`.

### The Actual Path and Its Cost

- `EXPLAIN` is the plan before execution. `EXPLAIN FULL` runs the query for real, so it creates
  load.
- `BTREE_EXACT` computes Exact distances over rows narrowed by a predicate index, while
  `ANN_DIRECT` starts from ANN candidates. If you used AUTO, check which path was taken first.
- `SOURCE_ROWS=0` means the source was fully scanned zero times. It does not mean there was no
  candidate source fetch, index I/O, or filter verification.
- DELTA/EXACT_REFILL, IVF VISITS, FP64, and BLOCK IO/CACHE show the delta, the top-up, the
  search volume, and the cache effect respectively. BLOCK IO is not the same as the number of
  physical SSD reads.
- HNSW can use a B-tree Exact path for a FILTER the index can handle. IVF chooses between Exact
  and ANN based on predicate selectivity and the pre-search budget. A complex FILTER still falls
  back to the general evaluation path.
- Writing `ORDER BY VECTOR_DISTANCE(...)` in plain SQL does not automatically guarantee ANN use.
  When you need ANN, use the VECTOR_SEARCH relation.

### IVF Resource Budget

IVF memory is set by the server startup property `VECTOR_IVF_MEMORY_LIMIT`. The default is
1 GiB (`1073741824`) and the minimum is 1 MiB; it cannot be changed with `ALTER SYSTEM` while
running. The default 1 GiB is divided into BUILD 512 MiB, CACHE 256 MiB, and SEARCH 256 MiB. Up
to 8 searches are active at once, and the default budget per search is 32 MiB.

This is an **IVF-only budget**. It is not a ceiling on total process RSS, which also covers
HNSW, the source DB buffers, plain SQL, and the OS file cache.

Check free disk space as well.

- When the training sample is larger than the BUILD budget, temporary disk is used. If even the
  minimum space for centroids and auxiliary arrays is short, the build ends in an error.
- While a large index is being built, the sort stage and the new search files briefly coexist.
  Do not look only at the final file size; reserve room for both.

When measuring performance, separate the file verification and loading time of the first search
from the warm repeat latency. Record model inference time, DB execute and full fetch, rerank,
and LLM generation time separately as well.

## Backup and Compatibility

### Tool Input and Output

machsql displays a VECTOR as numeric JSON. The following is a client-side format and CSV export,
which you can run after the model-free exercise in 11.1.

```bash
machloader -s "$M89_HOST" -P "$M89_PORT" -u "$M89_USER" -p "$M89_PASSWORD" \
  -c -t M89_DOCS -f m89_docs.fmt -I
machloader -s "$M89_HOST" -P "$M89_PORT" -u "$M89_USER" -p "$M89_PASSWORD" \
  -o -f m89_docs.fmt -d m89_docs.csv -I
```

If you prepared the same schema and tables in a separate new exercise DB, load them with the
same format using `-i -f m89_docs.fmt -d m89_docs.csv -I`.

- The vector array in the CSV contains commas, so keep the quoting.
- The format and CSV do not replace the table DDL, indexes, or SPACE settings.
- For a value roundtrip, check the FLOAT32 values, NULLs, and dimension, not just the shape of
  the output string.

```sql
SAVE DATA INTO '/absolute_exercise_path_writable_by_the_server/m89_docs.csv'
AS SELECT ID,TENANT,DOC_ID,BODY,V FROM M89_DOCS ORDER BY ID;
```

The SAVE DATA path is on the server filesystem. A file written on a remote server does not
appear in the client's current directory.

### Backup and Read-Only MOUNT

Run the backup with a new name. The path below is a backup path the server resolves.

```sql
BACKUP DATABASE INTO DISK='m89_manual_backup';
MOUNT DATABASE 'm89_manual_backup' TO M89_BAK;
SELECT COUNT(*) AS BACKUP_ROWS FROM M89_BAK.SYS.M89_DOCS;
SELECT ID,BODY,VECTOR_DIM(V) AS DIM FROM M89_BAK.SYS.M89_DOCS ORDER BY ID;
UMOUNT DATABASE M89_BAK;
```

If you have run only 11.1, `BACKUP_ROWS` is 6. A mounted DB is read-only and vector search works
only through the Exact path, so do not REBUILD a mounted target.

Perform a physical restore in **a new, independent home with a binary that includes the same
features**.

1. Do not create the DB to be restored in advance with `-c`.
2. Run `machadmin -r <absolute backup path>`. Check the target home again so that you do not
   overwrite a business DB.
3. Start the server, check the data and index state, then `WAIT`.

The backup scope is as follows.

- Confirm that the TRANSACTION source data and the catalog went into the backup.
- BM25 material is contained in the source SQLite file.
- After a restore, HNSW and IVF are rebuilt from the source as a new incarnation, so they do not
  share physical files with the live instance.
- A logical RESTORE of the SQL catalog cannot replace a physical restore of the search indexes.

### Compatibility

| Item | What is supported |
|---|---|
| DB format | 7.0 |
| Protocol | 4.0.5 |
| META version | Standard 19.0, Cluster 18.0 |
| native VECTOR | VECTOR type code 173 |
| New SDK → a verified older 4.0.4 server | That server's existing SQL, ARRAY, and DECIMAL features keep working; native VECTOR raises a missing-feature error |
| Old SDK → a new server | If the server has the VECTOR SQL functions, use the numeric JSON string with TO_VECTOR and the VECTOR_TO_JSON path |

Starting the DB, mounting a backup, and performing a physical restore all require that the META
major and minor match between the server and the data. The physical data and backups of 8.7 have
a different META version and are rejected in 8.9, so plan an upgrade from 8.7 as a logical export
and reload, and verify it beforehand in a dedicated environment.

Within 8.9, the Standard META went from 18 to 19 when the retention schedule metadata was added.
An existing 8.9 DB created with META 18 is upgraded at startup, but an upgraded DB cannot be
opened again by a META 18 engine. For the full scope, see
[Versions and Compatibility](/dbms-8.9/reference/support-scope-constraints/compatibility-version/#dbms-89-array-meta)
and [8.9 Retention First-Run Time](/dbms-8.9/reference/support-scope-constraints/compatibility-version/#retention-start-at-compatibility).

Installing a new SDK package can still leave an older JAR, assembly, or module on another path
being loaded. Check the actual import path, classpath, and assembly location.

## Recursive SQL Support Scope

| Item | Current scope |
|---|---|
| Recursive structure | An anchor plus a recursive term with one direct self-reference, UNION or UNION ALL |
| Mixed CTEs | Non-recursive and recursive CTEs can be defined together in the same WITH RECURSIVE |
| Several consumers | Each reads the accumulated result of the same recursive producer independently |
| Integers | Promote to LONG or ULONG to avoid narrowing the range during iteration. Match the type of ID references too |
| DECIMAL | Keep the anchor's precision and scale and CAST recursive values into the same domain |
| String paths | Declare a sufficient VARCHAR width in the anchor and recursive term. For long paths, check the cost and whether truncation occurs |
| Accumulated deduplication under recursive UNION | Integers, reals, DECIMAL, DATETIME, VARCHAR, BINARY, IP |
| Types excluded from recursive UNION | TEXT, CLOB, BLOB, JSON, ARRAY, and VECTOR raise an explicit error |
| UNION ALL payload | No accumulated deduplication. The type range is what ordinary row transport supports; verify large values, NULLs, and types with a real query |

**Not supported:** mutual recursion, an outer correlated reference from the producer, and
aggregates, windows, sorting, LIMIT, subqueries, SEARCH/CYCLE, or Cluster propagation inside the
recursive term.

That list covers what is forbidden inside the recursive term; it does not restrict the final
consumer or a non-recursive CTE. For example, GROUP BY and ORDER BY in the final consumer, and
NOT EXISTS for picking a representative path, can be used as in the exercises above.

The following three points are often misread.

- Neither PostgreSQL's full set of recursive extensions nor SQL Server's MAXRECURSION option is
  supported.
- The depth 0 to 4 limit in the demo CLI is an application policy. It does not mean the SQL
  engine's global maximum iteration count is 4.
- The parser's CTE expansion limit and the recursive iteration count and depth at run time are
  different concepts.

## Read Consistency

The several TRANSACTION files a recursive statement references are pinned so their read points
do not mix. If the read state cannot be captured, a partial result is not returned as success.

| Error or state | Meaning and handling |
|---|---|
| RECURSIVE_READ_CAPTURE | Contention while capturing the read state. Check change frequency, query range, and load, then retry per your application policy |
| RECURSIVE_READ_CONTEXT | The read point of a new statement cannot be aligned with a user transaction that has already read |
| QUERY_TIMEOUT or cancellation | Treat the query as failed and do not use partial results from the same request in the final answer |
| MAX_QPX_MEM exceeded | Reduce the range, relationship types, depth, and path width, and check the execution memory |
| Recursive syntax or type error | Do not dismiss a static error because the branch was not executed or the anchor was empty |

A `RECURSIVE_READ_CONTEXT` does not mean uncommitted changes were rolled back automatically.
The application has to decide whether to end the transaction, ROLLBACK explicitly, or retry.

The consistency epoch is currently global, so a commit on an unrelated table or even a failed
commit attempt can conservatively conflict with a user transaction that has already started. Do
not assume contention disappears merely because you wrapped the work in BEGIN.

Recursive results are built in execution memory and do not spill to disk. A consumer's LIMIT
alone does not end the producer's iteration early, so give `UNION ALL` a termination condition.
Path counts explode not only from cycles but also from branching and parallel relationships.

## Recursive Execution Plans

Run the following two statements separately. FULL runs the query for real, so even checking the
plan can create load.

```sql
EXPLAIN WITH RECURSIVE R(NODE_ID) AS (SELECT node_id FROM M89_G_NODE WHERE kb_id=1 AND node_id=2 UNION SELECT E.target_id FROM M89_G_EDGE E,R WHERE E.kb_id=1 AND E.state='APPROVED' AND E.source_id=R.node_id) SELECT NODE_ID FROM R ORDER BY NODE_ID;
EXPLAIN FULL WITH RECURSIVE R(NODE_ID) AS (SELECT node_id FROM M89_G_NODE WHERE kb_id=1 AND node_id=2 UNION SELECT E.target_id FROM M89_G_EDGE E,R WHERE E.kb_id=1 AND E.state='APPROVED' AND E.source_id=R.node_id) SELECT NODE_ID FROM R ORDER BY NODE_ID;
```

Check the following in the plan.

- In the operator tree of a plain EXPLAIN, look for `RECURSIVE CTE RESULT` and `WORK`, and for
  the INDEX or FULL SCAN and key range of the real tables.
- Distinguish the RESULT reader, which reads the same recursive producer, from the WORK reader,
  which reads the previous working set. The cost of a plain non-recursive CTE being inlined
  repeatedly is separate from this.
- Indexes such as `(kb_id,source_id,predicate_id)` and `(kb_id,target_id,predicate_id)` for the
  forward and reverse directions of a relationship, and `(kb_id,target_kind,target_id,chunk_id)`
  for evidence, are useful. Check that the actual key range reaches down to the ID.
- Read EXACT vector candidate scoring and a FULL SCAN of a plain structural table as different
  things.

The following three points are easy to misread in the plan output.

- FULL provides execution statistics, but some paths return only a profile. Do not conclude that
  an index was used merely because the FULL output contains no FULL SCAN string.
- Check whether the ITERATIONS, ROWS, and DUPLICATES shown for a CTE are post-execution values.
  A 0 in a plain EXPLAIN is not an estimated cardinality. `DUPLICATES=0` under UNION ALL does not
  mean there were no duplicates; it means those duplicates are not counted.
- Even when an index operator appears, repeatedly scanning the index range of a whole KB can be
  slow. Read the access range, SCAN open and fetch counts, and total execution time together.

Measure with the input graph, filters, document volume, and question fixed. Separate the first
run from warm repeats, and time from execute through the full fetch.

The public column width of EXPLAIN is 128 bytes. A depth beyond display indent 16 is preserved as
a `[DEPTH=N]` row, so a tool that parses the plan text must handle that marker.

In production, limit the number of start points, the permitted relationships, direction, depth,
visit conditions, and the number of selected documents together. Emitting every path and then
reducing it costs differently from keeping only the needed candidates or representative paths. Do
not use a measurement from this exercise's small graph as a latency guarantee at scale.

## Detailed Reference

- [Creating, altering, and waiting for an index](/dbms-8.9/reference/sql/syntax/index-syntax/#transaction-search-indexes)
- [Search index state and IVF memory](/dbms-8.9/reference/system-catalog/search-indexes/)
- [IVF memory setting](/dbms-8.9/reference/configuration/configuration/#vector_ivf_memory_limit)
- [TRANSACTION ordering, LIMIT, and recursive execution plans](/dbms-8.9/performance-tuning/performance-query-tuning/)
