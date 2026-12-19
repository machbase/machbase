---
type: dbms
title: Search your first documents with numeric vectors
weight: 10
nextstep: ai-search/search-indexes
toc: true
description: Compare keyword matches and distance rankings for sample passages represented by three numbers each.
aliases:
  - /dbms/ai-search-graphrag/getting-started/
  - /dbms-9.0/ai-search-graphrag/getting-started/
---

{{< dbms_since "v9.0.0" >}}

## Try search before installing a model {#try-search-before-installing-a-model}

An operator at site 1 searches for **pump**. Rows 1 and 4 of `M89_DOCS` have identical vectors but belong to different sites. Check that `TENANT=1` excludes row 4. Row 6 contains the word “pump” but has no embedding yet. The [hybrid exercise](/dbms/cookbook/hybrid-search/) shows how text search brings that row back into the candidate set.

{{< dbms-path "Run this exercise once" "Check server and account" "Store six passages" "Compare matches and distances" "Combine the rankings" "Check the permitted passages" >}}

To try document search, complete [connection setup](#preparing-the-connection) and the [first exercise](#run-first) on this page. Keep the six rows and the indexes to [rerun just the queries](#repeat).

## What you need for each method {#what-you-need-for-each-method}

This section teaches the search SQL using numeric vectors. No embedding model or LLM is needed.

| Method | Good starting point | What you need | Reading the result |
|---|---|---|---|
| BM25 | Product names, error codes, exact terms, keywords | A BM25 index on BODY | A larger text score ranks higher |
| Exact vector | Small document sets, narrow business predicates, comparing ANN accuracy | Stored vectors and a query vector | A smaller distance ranks higher |
| HNSW | ANN over a neighbor graph | An HNSW index on VECTOR | Approximate search; account for graph resources |
| Disk IVF | Scales where the whole index cannot stay in memory | An IVF index on VECTOR and its training | Searches some lists; tune the search volume with PROBES |
| Hybrid | Reflects keywords and meaning together | BM25 plus query and document vectors | Combines both branches' ranks with RRF |

- This targets **Standard TRANSACTION tables**. Do not read it as vector search on LOG or TAG, or as Cluster support.
- The VECTOR-capable platforms are Linux x86-64, Darwin arm64, and Windows x86-64 MinGW UCRT64. Even on the same platform, confirm that the installed package includes the VECTOR feature.
- `VECTOR(n)` stores 1 to 65,536 finite FLOAT32 numbers. A numeric ARRAY may have a different actual length per row within its declared bound.
- Splitting documents into **chunks** by paragraph, section, table, or procedure and preserving their origin, running the embedding model, and making the final LLM call are the application's responsibility.
- `TO_VECTOR('sentence',1024)` cannot embed text. The function converts **a numeric array written as text** into a VECTOR.
- HNSW and IVF are ANN methods. `MODE AUTO` does not force ANN; it may choose the Exact path depending on index state, distance, and filters.

## Preparing the Connection {#preparing-the-connection}

Choose a running **9.0 Standard practice server**. Your account needs permission to create and drop tables and indexes and to insert, update, and read data. If you already [verified the installation](/dbms/operations/install/validation-checklist/), skip database creation and server startup.

In this Bash example, `MACHBASE_HOME` is the local installation that contains `machsql`. Set `M89_HOST`, `M89_PORT`, and `M89_USER` to your server address, SQL port, and username. Use the example `SYS` account only in an isolated practice environment. For other accounts, check [required privileges](/dbms/operations/security/privileges/).

```bash
export MACHBASE_HOME=/opt/machbase
export PATH="$MACHBASE_HOME/bin:$PATH"
export M89_HOST=127.0.0.1 M89_PORT=5656 M89_USER=SYS
read -rsp 'Practice database password  ' M89_PASSWORD
export M89_PASSWORD
printf '\n'
```

Creating a new DB applies **only when an administrator has prepared a new dedicated installation home and that home has no DB yet**. In that case, create it with `machadmin -c` and start it with `machadmin -u` in that home.

Set `M89_PORT` to **the server SQL port reachable from the application**. A server-side `MACHBASE_PORT_NO` setting may override `PORT_NO` in `conf/machbase.conf`. With port mapping, the client-facing port can differ from the internal port. These exercises read the `M89_` variables. The [connection examples](/dbms/connect/#common-connection-information) use their own names.

First connect at the console and enter the password at the prompt.

```bash
machsql -s "$M89_HOST" -P "$M89_PORT" -u "$M89_USER"
```

At the `Mach>` prompt, check the edition, current database, and any existing objects that use the practice names. Check that the application connects to the same database.

```sql
SELECT EDITION FROM V$VERSION;
SELECT CURRENT_DATABASE();
SHOW TABLES;
EXIT;
```

You can start fresh if the first result is `STANDARD` and neither `M89_DOCS` nor `M89_ACL` exists. If you find an unfamiliar `M89_DOCS`, leave it in place and choose a separate practice environment. `SHOW TABLES` and `EXIT` are `machsql` commands.

| Exercise | Runtime to prepare |
|---|---|
| SQL | A DBMS 9.0 Standard server and machsql |
| Python RAG | Python 3.10 or later and the [BGE-M3 exercise packages](/dbms/ai-search/document-rag/#installation) |
| JDBC | Java 8 or later and a `machbase.jar` that supports VECTOR |
| Node | Node.js 18 or later and a VECTOR-capable ts-client |
| Go | Go 1.22 or later and a VECTOR-capable neo-client/v2 |
| .NET | This example uses .NET 8 and the unified connector set to `4.0-full`. |

When you practice SQL only, no Python model, ONNX, or LLM is required.

The native VECTOR SDK exercises require CMI 4.0.5 support on both the server and the SDK. An older wheel, JAR, npm, or NuGet file may still be installed, so check the version of the file that is actually loaded.

<a id="run-first-ref"></a>

## First Search Exercise {#run-first}

[Download 89_quickstart.sql](/assets/dbms/en/9.0/89_quickstart.sql)

In the directory where you saved the file, run the following command **once**. The file matches the full code below. A password passed on the command line may be visible in the process list. On a shared computer, omit `-p` and enter the password at the prompt.

```bash
machsql -s "$M89_HOST" -P "$M89_PORT" -u "$M89_USER" \
  -p "$M89_PASSWORD" -f 89_quickstart.sql
```

If `M89_DOCS` already exists, use the [repeatable queries](#repeat) below. The script inserts passages and creates indexes, replacing the HNSW index with IVF partway through. It checks duplicate entries in the document access list `M89_ACL`, drops that list, and leaves `M89_DOCS` in place. If you see `ERR-`, check the [remaining objects](/dbms/ai-search/troubleshooting/#cleanup) before restarting.

The three numbers in `VECTOR(3)` are hand-picked to illustrate search syntax and ranking. This step needs no text embedding model.

<details>
<summary>Show the full code</summary>

```sql
-- 9.0 search exercise. Run once on a fresh practice DB and keep M89_DOCS for later.
CREATE TRANSACTION TABLE M89_DOCS (
 ID INTEGER PRIMARY KEY, TENANT INTEGER, DOC_ID INTEGER, BODY TEXT,
 V VECTOR(3) PROPERTY(EMBEDDING_SPACE='m89-numeric-v1')
);
INSERT INTO M89_DOCS VALUES(1,1,10,'Pump valve and leak inspection','[1,0,0]');
INSERT INTO M89_DOCS VALUES(2,1,10,'Pump vibration and noise check',TO_VECTOR('[0.8,0.2,0]',3));
INSERT INTO M89_DOCS VALUES(3,1,20,'Motor bearing replacement',TO_VECTOR('[0,1,0]',3));
INSERT INTO M89_DOCS VALUES(4,2,30,'Pump inspection at a different site','[1,0,0]');
INSERT INTO M89_DOCS VALUES(5,1,40,'Restore a database backup','[0,0,1]');
INSERT INTO M89_DOCS VALUES(6,1,50,'Pump inspection awaiting embedding',NULL);
SELECT ID,TENANT,VECTOR_TO_JSON(V) AS VJSON FROM M89_DOCS ORDER BY ID;
CREATE INDEX M89_DOCS_TEXT ON M89_DOCS(BODY) INDEX_TYPE BM25 ANALYZER='CJK_EN';
ALTER INDEX M89_DOCS_TEXT WAIT TIMEOUT 60;
SELECT R.ID,R.BODY,R.__SEARCH_TEXT_SCORE FROM TEXT_SEARCH(
 TABLE M89_DOCS,TEXT BODY,QUERY_TEXT 'pump',FILTER(TENANT=1),TOP_K 3) R
 ORDER BY R.__SEARCH_TEXT_SCORE DESC,R.ID;
SELECT R.ID,R.__SEARCH_VECTOR_DISTANCE FROM VECTOR_SEARCH(
 TABLE M89_DOCS,VECTOR V,QUERY_VECTOR TO_VECTOR('[1,0,0]',3),
 SPACE 'm89-numeric-v1',METRIC COSINE,MODE EXACT,FILTER(TENANT=1),TOP_K 3) R
 ORDER BY R.__SEARCH_VECTOR_DISTANCE,R.ID;
CREATE INDEX M89_DOCS_TENANT ON M89_DOCS(TENANT) INDEX_TYPE BTREE;
CREATE INDEX M89_DOCS_VECTOR ON M89_DOCS(V) INDEX_TYPE HNSW DISTANCE=COSINE;
ALTER INDEX M89_DOCS_VECTOR WAIT TIMEOUT 60;
EXPLAIN FULL SELECT R.ID FROM VECTOR_SEARCH(TABLE M89_DOCS,VECTOR V,
 QUERY_VECTOR TO_VECTOR('[1,0,0]',3),SPACE 'm89-numeric-v1',
 MODE AUTO,FILTER(TENANT=1),TOP_K 3) R;
DROP INDEX M89_DOCS_VECTOR;
CREATE INDEX M89_DOCS_VECTOR ON M89_DOCS(V)
 INDEX_TYPE IVF DISTANCE=COSINE,LISTS=2,PROBES=2;
ALTER INDEX M89_DOCS_VECTOR WAIT TIMEOUT 60;
SELECT R.ID,R.BODY,R.__SEARCH_SCORE,R.__SEARCH_VECTOR_DISTANCE,R.__SEARCH_TEXT_SCORE
 FROM HYBRID_SEARCH(TABLE M89_DOCS,VECTOR V,TEXT BODY,
 QUERY_VECTOR TO_VECTOR('[1,0,0]',3),QUERY_TEXT 'pump',SPACE 'm89-numeric-v1',
 MODE AUTO,VECTOR_WEIGHT 0.5,VECTOR_CANDIDATES 10,TEXT_CANDIDATES 10,
 FILTER(TENANT=1),TOP_K 3) R ORDER BY R.__SEARCH_SCORE DESC,R.ID;
ALTER INDEX M89_DOCS_VECTOR SET PROBES=1;
ALTER INDEX M89_DOCS_VECTOR REBUILD;
ALTER INDEX M89_DOCS_VECTOR WAIT TIMEOUT 60;
CREATE TRANSACTION TABLE M89_ACL(USER_ID INTEGER,DOC_ID INTEGER);
INSERT INTO M89_ACL VALUES(7,10);
INSERT INTO M89_ACL VALUES(7,10);
SELECT R.ID,R.BODY FROM TEXT_SEARCH(TABLE M89_DOCS AS D,TEXT D.BODY,
 QUERY_TEXT 'pump',FILTER(D.TENANT=1 AND EXISTS(
 SELECT 1 FROM M89_ACL A WHERE A.USER_ID=7 AND A.DOC_ID=D.DOC_ID)),TOP_K 10) R
 ORDER BY R.ID;
DROP TABLE M89_ACL;
SELECT R.ID,R.V_VECTOR_DISTANCE FROM VECTOR_SEARCH(TABLE M89_DOCS,VECTOR V,
 QUERY_VECTOR TO_VECTOR('[1,0,0]',3),SPACE 'm89-numeric-v1',MODE EXACT,
 RESULT_PREFIX 'V_',FILTER(TENANT=1),TOP_K 3) R ORDER BY R.V_VECTOR_DISTANCE,R.ID;
BEGIN;
UPDATE M89_DOCS SET BODY='Revised pump valve inspection procedure',V=TO_VECTOR('[0.9,0.1,0]',3) WHERE ID=1;
SELECT ID,BODY,VECTOR_TO_JSON(V) AS VJSON FROM M89_DOCS WHERE ID=1;
ROLLBACK;
SELECT ID,BODY,VECTOR_TO_JSON(V) AS VJSON FROM M89_DOCS WHERE ID=1;
SELECT TABLE_NAME,INDEX_NAME,STATE,ERROR_CODE,LAST_ERROR FROM V$TEXT_INDEXES WHERE TABLE_NAME='M89_DOCS';
SELECT TABLE_NAME,INDEX_NAME,STATE,BUILD_PHASE,PENDING_VECTOR_ROWS,LIST_COUNT,PROBE_COUNT
 FROM V$VECTOR_INDEXES WHERE TABLE_NAME='M89_DOCS';
SELECT VECTOR_TO_JSON(TO_VECTOR('[1,null]',4)) AS PADDED;
SELECT VECTOR_DIM(TO_VECTOR('[3,4]',2)) AS DIM,VECTOR_NORM(TO_VECTOR('[3,4]',2)) AS NORM;
SELECT VECTOR_TO_JSON(VECTOR_NORMALIZE(TO_VECTOR('[3,4]',2))) AS UNIT_VECTOR;
SELECT VECTOR_DISTANCE(TO_VECTOR('[3,0]',2),TO_VECTOR('[0,4]',2),'L2') AS D;
SELECT CAST(TO_VECTOR('[1,2,3]',3) AS FLOAT[3]);
-- Run cleanup separately. DROP TABLE M89_DOCS;
```

</details>

### Reading the Results {#reading-the-results}

| Example with `TENANT=1` | IDs in result order | What to check |
|---|---|---|
| Text search | 6, 1, 2 | ID 6 contains “pump” too. |
| Exact search by vector distance | 1, 2, 3 | ID 6 has no vector. ID 4 belongs to another site. |
| Hybrid search | 1, 2, 6 | IDs 1 and 2 rank first because both searches found them. ID 6 stays on its text score. |
| Access list for user 7 | 1, 2 | Only passages from permitted document 10 remain. |

This table uses the six sample rows, query, and ordering above. Changes to passages or index state can change both scores and order.

1. The first query returns six rows. The entire vector for ID 6 is SQL NULL.
2. `TEXT_SEARCH` returns IDs 1, 2, and 6, which contain “pump” in tenant 1. It excludes ID 4 because it belongs to tenant 2. The scores and their order can vary with index statistics.
3. The exact COSINE distance is 0 for ID 1 and about 0.0298575 for ID 2. IDs 3 and 5 are both at distance 1. The explicit `ORDER BY distance,ID` puts ID 3 first in this tie. The top three are 1, 2, 3. Vector search excludes ID 6 because its vector is SQL NULL.
4. A selective tenant filter can produce a `BTREE_EXACT` plan even with an HNSW index. The `AUTO` result for this tiny dataset cannot predict ANN recall on large datasets.
5. The script drops the VECTOR index and recreates it as IVF. To compare HNSW and IVF side by side, load the same data into separate tables.
6. The access-list query gives IDs 1 and 2 from document 10, which user 7 can read. EXISTS checks membership without duplicating passages when the list contains duplicate entries.
7. UPDATE makes the new values visible immediately. ROLLBACK restores the original text and vector for ID 1.

<a id="repeat-ref"></a>

### Queries you can run again {#repeat}

Since `M89_DOCS` and its BM25 index remain, you can run the following block independently. The first two queries search only site 1. The final `EXPLAIN FULL` actually runs the search without a filter. Use it only to inspect the plan in an isolated practice environment.

```sql
-- Keyword search only
SELECT R.ID,R.BODY,R.__SEARCH_TEXT_SCORE
FROM TEXT_SEARCH(TABLE M89_DOCS,TEXT BODY,QUERY_TEXT 'pump',
 FILTER(TENANT=1),TOP_K 3) R ORDER BY R.__SEARCH_TEXT_SCORE DESC,R.ID;

-- Vector search only. Distinguish the METRIC identifier in SQL from a scalar function's metric argument.
SELECT R.ID,R.__SEARCH_VECTOR_DISTANCE
FROM VECTOR_SEARCH(TABLE M89_DOCS,VECTOR V,
 QUERY_VECTOR TO_VECTOR('[1,0,0]',3),SPACE 'm89-numeric-v1',
 METRIC COSINE,MODE EXACT,FILTER(TENANT=1),TOP_K 3) R
ORDER BY R.__SEARCH_VECTOR_DISTANCE,R.ID;

-- Use this unfiltered plan only to inspect the search path. Keep tenant and ACL filters in your application.
EXPLAIN FULL SELECT R.ID FROM VECTOR_SEARCH(TABLE M89_DOCS,VECTOR V,
 QUERY_VECTOR TO_VECTOR('[1,0,0]',3),SPACE 'm89-numeric-v1',MODE AUTO,TOP_K 3) R;
```

The default BM25 analyzer, `CJK_EN`, tokenizes text as follows.

- A run of letters, digits, and underscores is treated as one token.
- Hangul, Han characters, hiragana, and katakana are split into single-character tokens and overlapping two-character tokens.
- It does not perform morphological analysis, translation, or simplified-traditional conversion.

Search terms separated by spaces are combined with OR. `QUERY_TEXT` accepts plain text. Use the FTS interface for MATCH expressions.

Existing `KO_EN` indexes keep their analyzer even after REBUILD. To switch, create an index with the new analyzer and use `WAIT` to confirm it is ready before moving queries to it.
