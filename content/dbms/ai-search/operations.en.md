---
type: dbms
title: Maintain search indexes and track changes
weight: 90
nextstep: ai-search/troubleshooting
toc: true
description: Check the changed source row, index readiness, and the search path the query actually used.
aliases:
  - /dbms/ai-search-graphrag/operations/
  - /dbms-9.0/ai-search-graphrag/operations/
---

{{< dbms_since "v9.0.0" >}}

## When a new passage is missing from results {#when-a-new-passage-is-missing-from-results}

Query the underlying row first. Check the document state and version and whether a vector exists. Next inspect the status and outstanding work in the [index views](/dbms/reference/system-catalog/search-indexes/). Adjust exploration settings and candidate counts only if exact search finds the passage and approximate search misses it.

## Interpret search status {#interpret-search-status}

| What to check | What you need | Check first |
|---|---|---|
| Missing text or vector result | `M89_DOCS` from the [fixed-vector exercise](/dbms/ai-search/getting-started/#run-first) | Source row, `V$TEXT_INDEXES`, and `V$VECTOR_INDEXES` |
| Change index settings | Check that the practice index uses IVF. | `INDEX_TYPE`, `LIST_COUNT`, `PROBE_COUNT` |
| Results differ in a backup | A readable backup image with the same build and format as the original | [Mount alias and path](/dbms/reference/system-catalog/vstorage-mount/) and original row count |
| Cannot read a recursive plan | `M89_G_` tables from the [relationship exercise](/dbms/ai-search/knowledge-model/#setup) | `EXPLAIN` on a regular cursor |

For read-only checks, stop after [Check status](#check-the-state-first). Administrators with the [required privileges](/dbms/operations/security/privileges/) can try index changes and backups in a separate practice environment.

## When Changes Become Visible to Search {#when-changes-become-visible-to-search}

In a TRANSACTION table, you can search your own changes before committing them. Other connections see the results of INSERT, UPDATE, and DELETE when they take a new read snapshot after COMMIT.

How changes are applied differs by index type.

- For a BM25 index in READY state, DML changes are part of the same transaction as the source. Only the initial build and REBUILD are background work.
- For HNSW and IVF, Machbase updates index files in the background. Searches include changes that are visible in the current snapshot even before the index files reflect them. You do not need to run REBUILD after every COMMIT.

Call `WAIT` and `REBUILD` outside a user transaction.

### When You Change the Body Text {#when-you-change-the-body-text}

Producing vectors is the application's job. Changing the body does not make the DB generate a new sentence vector, so you must store a new vector produced by the same model along with the new body.

To replace a whole document, build the new chunk embeddings first, then proceed in this order.

1. `BEGIN`
2. DELETE the existing chunks for that tenant and doc_id
3. INSERT all the new chunks
4. `COMMIT`

The `replace` code in [Document RAG](/dbms/ai-search/document-rag/) follows this sequence.

### Wait Limit for Lock Contention {#wait-limit-for-lock-contention}

Writes to the same row or unique key can wait for the other transaction to finish. Writes to disjoint rows and keys can proceed concurrently. `QUERY_TIMEOUT` (seconds) and cancellation apply to DML waiting for locks. Object DDL locks have a separate `DDL_LOCK_TIMEOUT` (seconds).

Changes to multiple TRANSACTION tables on one connection commit or roll back as one transaction. If the commit response is lost, check the outcome by business key on a new connection before retrying.

## Search State and Performance {#search-state-and-performance}

### Check the State First {#check-the-state-first}

```sql
SELECT TABLE_NAME,INDEX_NAME,STATE,ERROR_CODE,LAST_ERROR
FROM V$TEXT_INDEXES WHERE TABLE_NAME='M89_DOCS';
SELECT TABLE_NAME,INDEX_NAME,INDEX_TYPE,STATE,BUILD_PHASE,
 PROCESSED_ROWS,PENDING_VECTOR_ROWS,LIST_COUNT,PROBE_COUNT,MEMORY_BYTES,PEAK_BYTES
FROM V$VECTOR_INDEXES WHERE TABLE_NAME='M89_DOCS';
SELECT POOL,LIMIT_BYTES,MEMORY_BYTES,PEAK_BYTES,OWNER_COUNT,ACTIVE_COUNT,
 RESERVED_BYTES,RETIRED_BYTES FROM V$VECTOR_IVF_MEMORY;
```

After the first exercise you should see one row each for `M89_DOCS_TEXT` and `M89_DOCS_VECTOR`. The final indexes are BM25 and IVF. The vector index has two lists and `PROBE_COUNT` is 1. Five of the six rows have vectors because the vector in ID 6 is SQL NULL. If either name is missing, check the database connection and whether index creation succeeded.

- `STATE` is READY, BUILDING, REBUILDING, or FAILED. Read it together with the error code and message.
- `PENDING_VECTOR_ROWS` counts **vector rows** waiting for the physical index to catch up. A single file can contain many rows.
- Pending rows can appear again if ingestion continues after the index becomes READY.

| Index | Creation options and defaults | How to change |
|---|---|---|
| BM25 | ANALYZER='CJK_EN' or 'KO_EN' | Changing the analyzer means creating a new index |
| HNSW | DISTANCE=COSINE, M=16(2–64), EF_CONSTRUCTION=200(M–4096), EF_SEARCH=100(1–10000), STORAGE_PRECISION=FLOAT32/FLOAT16 | Fixed options require recreation |
| IVF | DISTANCE=COSINE, LISTS automatic, PROBES=min(32, actual LISTS) | Only PROBES can be changed dynamically with SET |

This example applies **only to the practice IVF index with two lists**. If the first script stopped with HNSW still in place, skip `SET PROBES`. The changes made by `SET PROBES=2` and `REBUILD` are independent. Adjusting the number of probes alone requires no rebuild.

```sql
ALTER INDEX M89_DOCS_VECTOR WAIT TIMEOUT 120;
ALTER INDEX M89_DOCS_VECTOR SET PROBES=2;
```

Run the following two statements only to practice rebuilding the index.

```sql
ALTER INDEX M89_DOCS_VECTOR REBUILD;
ALTER INDEX M89_DOCS_VECTOR WAIT TIMEOUT 120;
```

The default wait for `WAIT` is 60 seconds, and `TIMEOUT 0` checks the current state without waiting. The build is not canceled when the wait expires, so check **acceptance** and **completion** of a REBUILD separately.

`CREATE INDEX IF NOT EXISTS` leaves the existing definition alone when the name matches. It does not verify that the new request's distance function or properties match the existing index, so check which definition is actually in effect in the management views.

The index options have the following constraints.

- FLOAT16 in HNSW is an internal index representation. The source VECTOR column stays FLOAT32.
- Automatic IVF `LISTS` sizing starts from `min(1024,ceil(sqrt(vector rows)))` and accounts for the memory budget. The 1,024 cap in that formula applies to automatic sizing. When you specify `LISTS` explicitly, the server does not silently reduce it to fit available resources.
- `PROBES` ranges from 1 to the actual `LISTS`, and changing it does not require a REBUILD.
- There is no syntax for changing `LISTS` or HNSW's `M` and `EF` with `ALTER ... SET`.

### The Actual Path and Its Cost {#the-actual-path-and-its-cost}

- `EXPLAIN` is the plan before execution. `EXPLAIN FULL` runs the query for real, so it creates load.
- `BTREE_EXACT` computes Exact distances over rows narrowed by a predicate index, while `ANN_DIRECT` starts from ANN candidates. If you used AUTO, check which path was taken first.
- `SOURCE_ROWS=0` means there were no full scans of that source. Fetching candidate rows, reading indexes, and checking filters may still have taken place.
- DELTA/EXACT_REFILL, IVF VISITS, FP64, and BLOCK IO/CACHE show the delta, the top-up, the search volume, and the cache effect respectively. BLOCK IO is not the same as the number of physical SSD reads.
- HNSW can use a B-tree Exact path for a FILTER the index can handle. IVF chooses between Exact and ANN based on predicate selectivity and the pre-search budget. A complex FILTER still falls back to the general evaluation path.
- An `ORDER BY VECTOR_DISTANCE(...)` clause alone does not guarantee that an ordinary query uses ANN. To request approximate search, use `VECTOR_SEARCH`.

### IVF Resource Budget {#ivf-resource-budget}

Set the IVF memory budget with `VECTOR_IVF_MEMORY_LIMIT` at server startup. The default is 1 GiB (`1073741824` bytes), and the minimum is 1 MiB. You cannot change it at runtime with `ALTER SYSTEM`. By default, BUILD uses 512 MiB, CACHE 256 MiB, and SEARCH 256 MiB. Up to eight searches can run at once, with 32 MiB per search.

This budget covers **IVF only**. Allow additional memory for HNSW, database buffers, other SQL operations, and the operating system’s file cache.

Check free disk space as well.

- When the training sample is larger than the BUILD budget, temporary disk is used. If even the minimum space for centroids and auxiliary arrays is short, the build ends in an error.
- During a large index build, temporary sort files can coexist with the new search files. Reserve disk space for both.

The first query includes time to verify and load files. Measure it separately from repeated queries. To find where the application spends time, record model inference, database execution and fetching, reranking, and answer generation separately.

## Backup and Compatibility {#backup-and-compatibility}

### Tool Input and Output {#tool-input-and-output}

`machsql` displays VECTOR values as numeric JSON arrays. After the [first search](/dbms/ai-search/getting-started/), use [machloader](/dbms/reference/command-line-tools/machloader/) on the client to create a format file with `-c` and export data with `-o`. The `-I` option reduces progress output. Work in a directory with no conflicting files and check success after each step. A password passed with `-p` may appear in the process list.

```bash
machloader -s "$M89_HOST" -P "$M89_PORT" -u "$M89_USER" -p "$M89_PASSWORD" \
  -c -t M89_DOCS -f m89_docs.fmt -I
machloader -s "$M89_HOST" -P "$M89_PORT" -u "$M89_USER" -p "$M89_PASSWORD" \
  -o -f m89_docs.fmt -d m89_docs.csv -I
```

To load the data in a fresh practice database, prepare the same schema and table and use the same format file with `-i -f m89_docs.fmt -d m89_docs.csv -I`.

- The vector array in the CSV contains commas, so keep the quoting.
- The format and CSV do not replace the table DDL, indexes, or SPACE settings.
- For a value roundtrip, check the FLOAT32 values, NULLs, and dimension, not just the shape of the output string.

```sql
SAVE DATA INTO '/absolute/writable/practice/path/m89_docs.csv'
AS SELECT ID,TENANT,DOC_ID,BODY,V FROM M89_DOCS ORDER BY ID;
```

The SAVE DATA path is on the server filesystem. A file written on a remote server does not appear in the client's current directory.

### Backup and Read-Only MOUNT {#backup-and-read-only-mount}

This example assumes `SYS` owns `M89_DOCS` in a dedicated practice database. If a different user created it, change the owner in the SQL. `BACKUP DATABASE` backs up the entire database. Check backup privileges and free disk space, then specify an unused backup path. The server resolves `m89_manual_backup`.

[Chapter 16 · Backup and restore](/dbms/backup/) · Even with one DB, omitting the name saves the entire instance. Specify the name as in `BACKUP DATABASE MACHBASEDB` for mounts and online restore.

This assumes M89_DOCS is in the default DB. Substitute its actual DB name if different.

```sql
BACKUP DATABASE MACHBASEDB INTO DISK='m89_manual_backup';
```

Mount the backup after it succeeds and you confirm that `M89_BAK` is absent from the [current mount list](/dbms/reference/system-catalog/vstorage-mount/).

```sql
MOUNT DATABASE 'm89_manual_backup' TO M89_BAK;
SELECT NAME, PATH, MOUNTDB FROM V$STORAGE_MOUNT_DATABASES;
```

Check that `MOUNTDB` is `M89_BAK` and that `PATH` points to the image you just created. If mounting failed or the image differs, stop before querying or unmounting. `ERR-02839` means the alias cannot be found.

```sql
SELECT COUNT(*) AS BACKUP_ROWS FROM M89_BAK.SYS.M89_DOCS;
SELECT ID,BODY,VECTOR_DIM(V) AS DIM FROM M89_BAK.SYS.M89_DOCS ORDER BY ID;
```

For an image taken just after the [first search](/dbms/ai-search/getting-started/), `BACKUP_ROWS` is 6. IDs 1–5 have `DIM=3` and ID 6 has a NULL `DIM`. A mounted database is read-only. Its vector searches use the exact path only. Do not attempt a rebuild.

Read all results and close the cursor, then unmount only the image you mounted for this exercise.

```sql
UMOUNT DATABASE M89_BAK;
```

> Use a [separate instance backup](/dbms/backup/offline/) for physical restore below. The MACHBASEDB-only image above supports mounts or online restore only.

Perform a physical restore in **a new, independent home with a binary that includes the same features**.

1. Do not create the DB to be restored in advance with `-c`.
2. Run `machadmin -r <absolute-backup-path>`. Check the destination home again to avoid overwriting a production database.
3. Start the server, check the data and index state, then `WAIT`.

The backup scope is as follows.

- Confirm that the TRANSACTION source data and the catalog went into the backup.
- Backups include BM25 source text and index definitions.
- After a restore, HNSW and IVF rebuild their index files from the restored data. The production and restored servers use separate files.
- A logical RESTORE of the SQL catalog cannot replace a physical restore of the search indexes.

### Compatibility {#compatibility}

| Item | What is supported |
|---|---|
| DB format | 7.0 |
| Protocol | 4.0.5 |
| META version | Standard 19.0, Cluster 18.0 |
| native VECTOR | VECTOR type code 173 |
| New SDK → a verified older 4.0.4 server | That server's existing SQL, ARRAY, and DECIMAL features keep working; native VECTOR raises a missing-feature error |
| Old SDK → a new server | If the server has the VECTOR SQL functions, use the numeric JSON string with TO_VECTOR and the VECTOR_TO_JSON path |

To start the database, mount a backup, or restore physical files, the server and data must have matching major and minor META versions. Machbase 9.0 rejects 8.7 physical data and backups because the META versions differ. Plan a logical export and reload for the upgrade from 8.7 and rehearse it in a dedicated environment.

Older catalogs require a logical migration when moving to the new storage format. [Migrate across storage formats](/dbms/operations/install/upgrade/#storage-format-migration)

Installing a new SDK package can still leave an older JAR, assembly, or module on another path being loaded. Check the actual import path, classpath, and assembly location.

## Recursive SQL Support Scope {#recursive-sql-support-scope}

| Item | Current scope |
|---|---|
| Recursive structure | Anchor and recursive term with one direct self-reference, joined by UNION or UNION ALL |
| Mixed CTEs | Non-recursive and recursive CTEs can be defined together in the same WITH RECURSIVE |
| Multiple references to one recursive CTE | Each reader accesses the same accumulated result independently |
| Integers | Promote to LONG or ULONG to avoid narrowing the range during iteration. Match the type of ID references too |
| DECIMAL | Keep the anchor's precision and scale and CAST recursive values into the same domain |
| String paths | Declare a sufficient VARCHAR width in the anchor and recursive term. For long paths, check the cost and whether truncation occurs |
| Accumulated deduplication under recursive UNION | Integers, reals, DECIMAL, DATETIME, VARCHAR, BINARY, IP |
| Types excluded from recursive UNION | TEXT, CLOB, BLOB, JSON, ARRAY, and VECTOR raise an explicit error |
| Columns in UNION ALL | Preserves duplicates across iterations. Use supported row types and test large values and NULLs with your query. |

**Restrictions on recursion**  The recursive term cannot contain aggregates, window functions, sorting, LIMIT, or subqueries. Machbase also excludes mutual recursion, correlated references to the outer query, SEARCH/CYCLE, and propagation to Cluster.

You can still filter, group, and order the result in the outer query or a separate non-recursive CTE. The examples use GROUP BY and ORDER BY after recursion and NOT EXISTS to select a representative path.

Keep these limits in mind when planning a traversal.

- Specify the stopping depth and cycle conditions directly in SQL. Machbase does not support `MAXRECURSION`.
- The example CLI accepts a depth from 0 through 4. The application sets that limit. The SQL engine can run more than four iterations.
- The parser limits CTE expansion separately from the iteration count and traversal depth at runtime.

## Read Consistency {#read-consistency}

A recursive statement holds a consistent read point across all the TRANSACTION files it uses. If Machbase cannot capture that state, the statement fails without returning partial results as a successful query.

| Error or state | Meaning and handling |
|---|---|
| RECURSIVE_READ_CAPTURE | Contention while capturing the read state. Check change frequency, query range, and load, then retry per your application policy |
| RECURSIVE_READ_CONTEXT | The read point of a new statement cannot be aligned with a user transaction that has already read |
| QUERY_TIMEOUT or cancellation | Treat the query as failed and do not use partial results from the same request in the final answer |
| MAX_QPX_MEM exceeded | Reduce the range, relationship types, depth, and path width, and check the execution memory |
| Recursive syntax or type error | Do not dismiss a static error because the branch was not executed or the anchor was empty |

A `RECURSIVE_READ_CONTEXT` does not mean uncommitted changes were rolled back automatically. The application has to decide whether to end the transaction, ROLLBACK explicitly, or retry.

The current implementation tracks consistency with a global generation number. A commit on an unrelated table, or even a failed commit attempt, may cause a conflict with an active user transaction. BEGIN alone cannot prevent such conflicts.

Recursive results stay in memory. Machbase does not move them to disk when memory runs low. A LIMIT on the outer query cannot stop the recursion early, so include a stopping condition in `UNION ALL`. Branches, parallel edges, and cycles can all increase the number of paths quickly.

## Recursive Execution Plans {#recursive-execution-plans}

Use `machsql` or a regular cursor in the database where you created the [graph tables](/dbms/ai-search/knowledge-model/#setup). The queries use `M89_G_NODE` and `M89_G_EDGE`. Creating `M89_DOCS` alone does not set up those tables.

Run the following two statements separately. FULL runs the query for real, so even checking the plan can create load.

```sql
EXPLAIN WITH RECURSIVE R(NODE_ID) AS (SELECT node_id FROM M89_G_NODE WHERE kb_id=1 AND node_id=2 UNION SELECT E.target_id FROM M89_G_EDGE E,R WHERE E.kb_id=1 AND E.state='APPROVED' AND E.source_id=R.node_id) SELECT NODE_ID FROM R ORDER BY NODE_ID;
EXPLAIN FULL WITH RECURSIVE R(NODE_ID) AS (SELECT node_id FROM M89_G_NODE WHERE kb_id=1 AND node_id=2 UNION SELECT E.target_id FROM M89_G_EDGE E,R WHERE E.kb_id=1 AND E.state='APPROVED' AND E.source_id=R.node_id) SELECT NODE_ID FROM R ORDER BY NODE_ID;
```

Check the following in the plan.

- In the operator tree of a plain EXPLAIN, look for `RECURSIVE CTE RESULT` and `WORK`, and for the INDEX or FULL SCAN and key range of the real tables.
- RESULT reads the accumulated result of the recursive CTE. WORK reads only the previous iteration’s working set. Evaluate repeated expansion of non-recursive CTEs separately.
- Indexes such as `(kb_id,source_id,predicate_id)` and `(kb_id,target_id,predicate_id)` for the forward and reverse directions of a relationship, and `(kb_id,target_kind,target_id,chunk_id)` for evidence, are useful. Check that the actual key range reaches down to the ID.
- Distinguish scoring vector candidates in EXACT mode from a FULL SCAN of a table that stores graph relationships.

The following three points are easy to misread in the plan output.

- FULL provides execution statistics, but some paths return only a profile. Do not conclude that an index was used merely because the FULL output contains no FULL SCAN string.
- Check whether the ITERATIONS, ROWS, and DUPLICATES shown for a CTE are post-execution values. A 0 in a plain EXPLAIN is not an estimated cardinality. `DUPLICATES=0` under UNION ALL does not mean there were no duplicates; it means those duplicates are not counted.
- Even when an index operator appears, repeatedly scanning the index range of a whole KB can be slow. Read the access range, SCAN open and fetch counts, and total execution time together.

Measure with the input graph, filters, document volume, and question fixed. Separate the first run from warm repeats, and time from execute through the full fetch.

The public column width of EXPLAIN is 128 bytes. A depth beyond display indent 16 is preserved as a `[DEPTH=N]` row, so a tool that parses the plan text must handle that marker.

In production, limit the number of start points, the permitted relationships, direction, depth, visit conditions, and the number of selected documents together. Emitting every path and then reducing it costs differently from keeping only the needed candidates or representative paths. Do not use a measurement from this exercise's small graph as a latency guarantee at scale.

## Detailed Reference {#detailed-reference}

- [Creating, altering, and waiting for an index](/dbms/sql/syntax/index-syntax/#transaction-search-indexes-ref)
- [Search index state and IVF memory](/dbms/reference/system-catalog/search-indexes/)
- [IVF memory setting](/dbms/reference/configuration/configuration/#vector_ivf_memory_limit)
- [TRANSACTION ordering, LIMIT, and recursive execution plans](/dbms/operations/tuning/performance-query-tuning/)
