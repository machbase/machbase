---
type: docs
title: '11.1 Getting Started'
weight: 10
toc: true
aliases:
  - /dbms-8.9/ai-search-graphrag/getting-started/
---

{{< dbms_since "v8.9.0" >}}

This section teaches the search SQL using numeric vectors. No embedding model or LLM is needed.

| Method | Good starting point | What you need | Reading the result |
|---|---|---|---|
| BM25 | Product names, error codes, exact terms, keywords | A BM25 index on BODY | A larger text score ranks higher |
| Exact vector | Small document sets, narrow business predicates, comparing ANN accuracy | Stored vectors and a query vector | A smaller distance ranks higher |
| HNSW | ANN over a neighbor graph | An HNSW index on VECTOR | Approximate search; account for graph resources |
| Disk IVF | Scales where the whole index cannot stay in memory | An IVF index on VECTOR and its training | Searches some lists; tune the search volume with PROBES |
| Hybrid | Reflects keywords and meaning together | BM25 plus query and document vectors | Combines both branches' ranks with RRF |

- This targets **Standard TRANSACTION tables**. Do not read it as vector search on LOG or TAG, or as Cluster support.
- The VECTOR-capable platforms are Linux x86-64, Darwin arm64, and Windows x86-64 MinGW UCRT64.
  Even on the same platform, confirm that the installed package includes the VECTOR feature.
- `VECTOR(n)` stores 1 to 65,536 finite FLOAT32 numbers. A numeric ARRAY may have a different actual length per row within its declared bound.
- Splitting documents into **chunks** by paragraph, section, table, or procedure and preserving their origin, running the embedding model, and making the final LLM call are the application's responsibility.
- `TO_VECTOR('sentence',1024)` is not an embedding API. The function converts **the text of a numeric array** into a VECTOR.
- HNSW and IVF are ANN methods. `MODE AUTO` does not force ANN; it may choose the Exact path depending on index state, distance, and filters.

## Preparing the Connection

In the Bash commands below, set the actual installation home and the address and port of your
**exercise server**. If an exercise server is already running, the DB creation command is not
needed.

```bash
export MACHBASE_HOME=/opt/machbase89-lab
export PATH="$MACHBASE_HOME/bin:$PATH"
export M89_HOST=127.0.0.1 M89_PORT=5656 M89_USER=SYS
read -rsp 'Exercise DB password: ' M89_PASSWORD
export M89_PASSWORD
printf '\n'
```

Creating a new DB applies **only when an administrator has prepared a new dedicated
installation home and that home has no DB yet**. In that case, create it with `machadmin -c`
and start it with `machadmin -u` in that home.

The port must match in three places.

- The `M89_PORT` environment variable
- `PORT_NO` in the actual `conf/machbase.conf`
- An existing `MACHBASE_PORT_NO` environment variable (correct it if it points to another port)

After that, save the SQL block as, for example, `m89.sql`, and run it in the following form.

```bash
machsql -s "$M89_HOST" -P "$M89_PORT" -u "$M89_USER" \
  -p "$M89_PASSWORD" -f m89.sql
```

| Exercise | Runtime to prepare |
|---|---|
| SQL | A DBMS 8.9 Standard server and machsql |
| Python RAG | Python 3.10 or later, the matching Python SDK, and the pinned embedding package below |
| JDBC | A Java 8 compatible example and the latest machbase.jar |
| Node | Node 18 or later and a ts-client that includes VECTOR |
| Go | Go 1.22 or later and a neo-client/v2 that includes VECTOR |
| .NET | This example uses net8.0 with the latest 4.0/full or Universal provider |

When you practice SQL only, no Python model, ONNX, or LLM is required.

The native VECTOR SDK exercises require CMI 4.0.5 support on both the server and the SDK. An
older wheel, JAR, npm, or NuGet file may still be installed, so check the version of the file
that is actually loaded.

## First Search Exercise

Save the whole block below as `89_quickstart.sql` and run it with the
`machsql ... -f 89_quickstart.sql` form shown above. If an object of the same name already
exists, stop and clean it up first.

The tables you create are used by the exercises in later sections, so leave them in place at the
end.

The first three numbers are not real embeddings of sentence meaning; they are synthetic vectors
for checking SQL behavior.

[Download the full code: 89_quickstart.sql](/assets/dbms-8.9/89_quickstart.sql)

<details>
<summary>Show the full code</summary>

```sql
-- 8.9 search exercise: run once on a new dedicated DB. Keep M89_DOCS at the end.
CREATE TRANSACTION TABLE M89_DOCS (
 ID INTEGER PRIMARY KEY, TENANT INTEGER, DOC_ID INTEGER, BODY TEXT,
 V VECTOR(3) PROPERTY(EMBEDDING_SPACE='m89-numeric-v1')
);
INSERT INTO M89_DOCS VALUES(1,1,10,'펌프 밸브 점검과 누수 확인','[1,0,0]');
INSERT INTO M89_DOCS VALUES(2,1,10,'펌프 진동과 소음 점검',TO_VECTOR('[0.8,0.2,0]',3));
INSERT INTO M89_DOCS VALUES(3,1,20,'모터 베어링 교체',TO_VECTOR('[0,1,0]',3));
INSERT INTO M89_DOCS VALUES(4,2,30,'다른 사업장의 펌프 점검','[1,0,0]');
INSERT INTO M89_DOCS VALUES(5,1,40,'데이터베이스 백업 복원','[0,0,1]');
INSERT INTO M89_DOCS VALUES(6,1,50,'펌프 점검 임베딩 대기',NULL);
SELECT ID,TENANT,VECTOR_TO_JSON(V) AS VJSON FROM M89_DOCS ORDER BY ID;
CREATE INDEX M89_DOCS_TEXT ON M89_DOCS(BODY) INDEX_TYPE BM25 ANALYZER='CJK_EN';
ALTER INDEX M89_DOCS_TEXT WAIT TIMEOUT 60;
SELECT R.ID,R.BODY,R.__SEARCH_TEXT_SCORE FROM TEXT_SEARCH(
 TABLE M89_DOCS,TEXT BODY,QUERY_TEXT '펌프',FILTER(TENANT=1),TOP_K 3) R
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
 QUERY_VECTOR TO_VECTOR('[1,0,0]',3),QUERY_TEXT '펌프',SPACE 'm89-numeric-v1',
 MODE AUTO,VECTOR_WEIGHT 0.5,VECTOR_CANDIDATES 10,TEXT_CANDIDATES 10,
 FILTER(TENANT=1),TOP_K 3) R ORDER BY R.__SEARCH_SCORE DESC,R.ID;
ALTER INDEX M89_DOCS_VECTOR SET PROBES=1;
ALTER INDEX M89_DOCS_VECTOR REBUILD;
ALTER INDEX M89_DOCS_VECTOR WAIT TIMEOUT 60;
CREATE TRANSACTION TABLE M89_ACL(USER_ID INTEGER,DOC_ID INTEGER);
INSERT INTO M89_ACL VALUES(7,10);
INSERT INTO M89_ACL VALUES(7,10);
SELECT R.ID,R.BODY FROM TEXT_SEARCH(TABLE M89_DOCS AS D,TEXT D.BODY,
 QUERY_TEXT '펌프',FILTER(D.TENANT=1 AND EXISTS(
 SELECT 1 FROM M89_ACL A WHERE A.USER_ID=7 AND A.DOC_ID=D.DOC_ID)),TOP_K 10) R
 ORDER BY R.ID;
DROP TABLE M89_ACL;
SELECT R.ID,R.V_VECTOR_DISTANCE FROM VECTOR_SEARCH(TABLE M89_DOCS,VECTOR V,
 QUERY_VECTOR TO_VECTOR('[1,0,0]',3),SPACE 'm89-numeric-v1',MODE EXACT,
 RESULT_PREFIX 'V_',FILTER(TENANT=1),TOP_K 3) R ORDER BY R.V_VECTOR_DISTANCE,R.ID;
BEGIN;
UPDATE M89_DOCS SET BODY='펌프 밸브 점검 절차 개정',V=TO_VECTOR('[0.9,0.1,0]',3) WHERE ID=1;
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
-- Clean up separately: DROP TABLE M89_DOCS;
```

</details>

### Reading the Results

1. The first query returns 6 rows. The whole vector of ID6 is SQL NULL.
2. `TEXT_SEARCH` returns ID1, 2, and 6, which contain `펌프` within tenant=1. ID4 is excluded
   because it is tenant=2. The text scores and their order can change with index statistics.
3. In the COSINE Exact search, the distance of ID1 is 0 and ID2 is about 0.0298575. ID3 and ID5
   both have a distance of 1, so the explicit `ORDER BY distance,ID` decides the display order.
   Top-3 is therefore ID1, 2, 3. ID6, whose vector is SQL NULL, is excluded from vector search.
4. Even with an HNSW index, a narrow tenant filter may run as `BTREE_EXACT`. Do not use `AUTO`
   working well in this small example as evidence of ANN Recall at scale.
5. The same VECTOR index was dropped and recreated as IVF. To compare HNSW and IVF side by side,
   load the same data into separate tables.
6. The ACL query returns ID1 and 2 of document 10, which user 7 can read. Even with duplicate
   ACL rows, EXISTS rather than a JOIN keeps the source chunk from being duplicated.
7. Right after the UPDATE the new values are visible, but after ROLLBACK the body and vector of
   ID1 are restored.

### Search Examples You Can Rerun Independently

The tables and the BM25 index are still in place, so you can run the following block on its own.

```sql
-- Keyword search only
SELECT R.ID,R.BODY,R.__SEARCH_TEXT_SCORE
FROM TEXT_SEARCH(TABLE M89_DOCS,TEXT BODY,QUERY_TEXT '펌프',
 FILTER(TENANT=1),TOP_K 3) R ORDER BY R.__SEARCH_TEXT_SCORE DESC,R.ID;

-- Vector search only: distinguish the SQL METRIC identifier from a scalar function metric argument.
SELECT R.ID,R.__SEARCH_VECTOR_DISTANCE
FROM VECTOR_SEARCH(TABLE M89_DOCS,VECTOR V,
 QUERY_VECTOR TO_VECTOR('[1,0,0]',3),SPACE 'm89-numeric-v1',
 METRIC COSINE,MODE EXACT,FILTER(TENANT=1),TOP_K 3) R
ORDER BY R.__SEARCH_VECTOR_DISTANCE,R.ID;

-- A filter-free plan is a diagnostic for checking the path. Do not remove tenant or ACL filters in a service.
EXPLAIN FULL SELECT R.ID FROM VECTOR_SEARCH(TABLE M89_DOCS,VECTOR V,
 QUERY_VECTOR TO_VECTOR('[1,0,0]',3),SPACE 'm89-numeric-v1',MODE AUTO,TOP_K 3) R;
```

The default BM25 analyzer is `CJK_EN`. It splits tokens as follows.

- A run of letters, digits, and underscores is treated as one token.
- Hangul, Han characters, hiragana, and katakana are split into single-character tokens and
  overlapping two-character tokens.
- It does not perform morphological analysis, translation, or simplified-traditional conversion.

Search terms separated by spaces are combined with OR. `QUERY_TEXT` is plain text, so it is not
an interface for running an FTS MATCH expression as it is.

An existing `KO_EN` index keeps working, and a REBUILD does not change its analyzer. To change
the analyzer, create a new index, confirm it is ready with `WAIT`, and then switch over.
