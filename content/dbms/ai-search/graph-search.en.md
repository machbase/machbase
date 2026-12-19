---
type: dbms
title: Hybrid search with graph relationships
weight: 60
nextstep: ai-search/ollama
toc: true
description: Start with “How do I check vibration on P-101?” Retrieve relevant documents and the paths that led to them.
aliases:
  - /dbms/ai-search-graphrag/graph-search/
  - /dbms-9.0/ai-search-graphrag/graph-search/
---

{{< dbms_since "v9.0.0" >}}

[Prepare the five graph tables](/dbms/ai-search/knowledge-model/#setup) once, then run the two query files. The first finds the pump and shows the direct search results. The second keeps only passages with a verified link to the pump. Both are read-only and run without an embedding model.

{{< dbms-path "Candidates for the pump vibration question" "Five passages" "Three current, published passages" "Two linked to the pump" "Eight rows with paths and evidence" >}}

## Evidence to keep with the answer {#evidence-to-keep-with-the-answer}

| Information | What the reader should check |
|---|---|
| Starting node | Confirm the equipment matches P-101 in the intended knowledge base. |
| Path | Compare the relationships and directions that lead to parts or symptoms. |
| Source text | Check the title, revision, and passage location of the supporting statement. |

If no relevant candidates appear, start with node states and filters in [Troubleshoot search results](/dbms/ai-search/troubleshooting/).

<a id="seed-ref"></a>

## Choose a starting node {#seed}

Prepare the [graph exercise data](/dbms/ai-search/knowledge-model/) first. Narrow the document candidates by relationship, then decide the ranking with a Hybrid search.

A real user question does not contain a node_id. The application finds the starting concept in this order.

1. Extract term candidates from the question with an LLM or identifier extraction.
2. Check whether those candidates exist among the canonical names and aliases in the DB.
3. When there is no exact match, find more candidates by running vector and BM25 searches on the concept descriptions.

Step 3 uses scores to rank the candidates. A score does not give the probability that a candidate is correct.

The three SQL statements below are, in order, an alias check, a Hybrid search over concepts, and a Hybrid search over documents without a graph restriction. The question vector in the example is the synthetic `[1,0,0]`.

[Download 89_graph_seeds.sql](/assets/dbms/en/9.0/89_graph_seeds.sql)

```bash
machsql -s "$M89_HOST" -P "$M89_PORT" -u "$M89_USER" \
  -p "$M89_PASSWORD" -f 89_graph_seeds.sql
```

Expect three result sets. Check one alias first, then three rows each from the concept and passage searches. If `M89_G_NODE` or `M89_G_CHUNK` is missing, check the server, database, and table owner against the original setup.

<details>
<summary>Show the full code</summary>

```sql
-- Check canonical names and aliases.
SELECT * FROM (
SELECT N.node_id,N.node_kind,N.label,N.description,
       N.label_key AS matched_alias,CAST(1 AS DOUBLE) AS seed_score,
       'EXACT_NAME' AS match_method
FROM M89_G_NODE N
WHERE N.kb_id=1 AND N.state='PUBLISHED' AND N.label_key IN ('p101')
  AND (N.node_kind='ENTITY' OR ('context'='taxonomy' AND N.node_kind='CLASS'))
  AND EXISTS(SELECT 1 FROM M89_G_EVIDENCE NS,M89_G_CHUNK C,M89_G_DOCUMENT D
      WHERE NS.kb_id=N.kb_id AND NS.target_kind='NODE' AND NS.target_id=N.node_id
        AND C.chunk_id=NS.chunk_id AND C.kb_id=NS.kb_id
        AND D.document_id=C.document_id AND D.kb_id=C.kb_id
        AND D.state='PUBLISHED' AND D.current_version=C.document_version)
UNION ALL
-- Look for an exact code or alias first.
-- Normalize alias_key with the same NFC and case rules used on ingestion.
SELECT N.node_id,N.node_kind,N.label,N.description,
       A.label_key AS matched_alias,CAST(1 AS DOUBLE) AS seed_score,
       'EXACT_ALIAS' AS match_method
FROM M89_G_NODE A,
     M89_G_NODE N
WHERE (A.node_kind='ALIAS' AND A.state='PUBLISHED' AND A.kb_id=1 AND A.label_key IN ('p101')
  AND N.state='PUBLISHED'
  AND (N.node_kind='ENTITY' OR ('context'='taxonomy' AND N.node_kind='CLASS'))
  AND EXISTS(
      SELECT 1 FROM M89_G_EVIDENCE AE,
     M89_G_CHUNK C,
     M89_G_DOCUMENT D
WHERE (AE.kb_id=A.kb_id AND AE.target_kind='NODE' AND AE.target_id=A.node_id
        AND D.state='PUBLISHED' AND D.current_version=C.document_version)
  AND (C.chunk_id=AE.chunk_id AND C.kb_id=AE.kb_id)
  AND (D.document_id=C.document_id AND D.kb_id=C.kb_id)
)
  AND EXISTS(
      SELECT 1 FROM M89_G_EVIDENCE NS,
     M89_G_CHUNK C,
     M89_G_DOCUMENT D
WHERE (NS.target_kind='NODE' AND NS.kb_id=N.kb_id AND NS.target_id=N.node_id
        AND D.state='PUBLISHED' AND D.current_version=C.document_version)
  AND (C.chunk_id=NS.chunk_id AND C.kb_id=NS.kb_id)
  AND (D.document_id=C.document_id AND D.kb_id=C.kb_id)
))
  AND (N.node_id=A.canonical_id AND N.kb_id=A.kb_id)
) MATCHES
ORDER BY matched_alias,node_id;

-- Search for concepts using query vectors and text.
-- Search concepts and entity descriptions with the full question, even if a name is missing.
SELECT R.node_id,R.node_kind,R.label,R.description,
       R.__SEARCH_VECTOR_DISTANCE,R.__SEARCH_TEXT_SCORE,
       R.__SEARCH_SCORE AS seed_score,'HYBRID' AS match_method
FROM HYBRID_SEARCH(
    TABLE M89_G_NODE AS N,
    VECTOR N.embedding,TEXT N.search_text,
    QUERY_VECTOR TO_VECTOR('[1,0,0]',3),
    QUERY_TEXT 'pump vibration',
    SPACE 'm89-g-node-v1',METRIC COSINE,MODE EXACT,
    VECTOR_CANDIDATES 100,TEXT_CANDIDATES 100,
    FILTER(
        N.kb_id=1 AND N.state='PUBLISHED'
        AND (N.node_kind='ENTITY' OR ('context'='taxonomy' AND N.node_kind='CLASS'))
        AND EXISTS(
            SELECT 1 FROM M89_G_EVIDENCE NS,
     M89_G_CHUNK C,
     M89_G_DOCUMENT D
WHERE (NS.target_kind='NODE' AND NS.kb_id=N.kb_id AND NS.target_id=N.node_id
              AND D.state='PUBLISHED' AND D.current_version=C.document_version)
  AND (C.chunk_id=NS.chunk_id AND C.kb_id=NS.kb_id)
  AND (D.document_id=C.document_id AND D.kb_id=C.kb_id)
)
    ),
    TOP_K 3
) R
ORDER BY R.__SEARCH_SCORE DESC,R.node_id;

-- Search documents directly. Label results without graph constraints separately.
SELECT R.chunk_id,R.body,R.document_id,R.document_version,R.locator,
       D.title,D.source_uri,R.__SEARCH_SCORE AS document_score
FROM HYBRID_SEARCH(
    TABLE M89_G_CHUNK AS C,VECTOR C.embedding,TEXT C.body,
    QUERY_VECTOR TO_VECTOR('[1,0,0]',3),QUERY_TEXT 'pump vibration',
    SPACE 'm89-g-chunk-v1',METRIC COSINE,MODE EXACT,
    VECTOR_CANDIDATES 100,TEXT_CANDIDATES 100,
    FILTER(
        C.kb_id=1
        AND EXISTS(
            SELECT 1 FROM M89_G_DOCUMENT D
            WHERE D.document_id=C.document_id AND D.kb_id=C.kb_id
              AND D.state='PUBLISHED' AND D.current_version=C.document_version
        )
    ),
    TOP_K 3
) R,M89_G_DOCUMENT D
WHERE D.document_id=R.document_id AND D.kb_id=1
  AND D.state='PUBLISHED' AND D.current_version=R.document_version
ORDER BY R.__SEARCH_SCORE DESC,R.chunk_id;
```

</details>

- The alias `p101` points to canonical ENTITY node 1. The `match_method` is `EXACT_ALIAS`.
- The concept search returns IDs 1 (Pump P-101), 3 (Bearing vibration), and 4 (Vibration inspection procedure), in that order. Only ENTITY rows are candidates. ALIAS and RELATION_TYPE rows in the same table stay out of the ranking.
- Direct document search returns the current, published passages 201, 202, and 203. It includes motor passage 203 even though there is no graph path to it.
- Unpublished 204 and older-version 205 are excluded from the direct search as well.

You must use vectors from the same model, revision, preprocessing, normalization, and SPACE both when storing and when asking. Do not mix this section's 3-dimensional synthetic vectors with real 1024-dimensional BGE-M3 vectors.

`TO_VECTOR` is a function that converts text holding a numeric array into a VECTOR. It does not embed a sentence.

<a id="evidence-ref"></a>

## Combine graph candidates with hybrid search {#evidence}

Passing the source IDs found along the graph into the FILTER of `HYBRID_SEARCH` restricts the candidates **before either search branch picks its Top-N**.

Every value in this example is fixed. The start point is pump 1, the maximum depth is 2, and the document Top-K is 3. A real application binds and passes a validated start point, business scope, depth, and question vector.

| CTE | What it does |
|---|---|
| readable_chunks | Current-version chunks of published documents |
| readable_nodes / readable_edges | Published nodes with current source evidence, plus approved relationships and a predicate type check |
| seeds / arcs / walk | Start points, bidirectional relationships, depth, paths, and cycle conditions |
| best_nodes | The representative path to each reached node per start point |
| candidate_routes / candidate_keys | The connection reason and the distinct set of document candidates |
| hits | The Hybrid Top-K within the candidates |
| picked_routes / path_steps | The representative path and its steps for the final documents |
| result_rows | Returns HIT, PATH, STEP, and EDGE_SOURCE as one result set |

Below is the complete SQL that performs everything from graph traversal through document search to returning the evidence in a single statement. It is long, but nothing is elided, so you can save it as `89_graph_rag.sql` and run it as is.


[Download 89_graph_rag.sql](/assets/dbms/en/9.0/89_graph_rag.sql)

```bash
machsql -s "$M89_HOST" -P "$M89_PORT" -u "$M89_USER" \
  -p "$M89_PASSWORD" -f 89_graph_rag.sql
```

The `seeds` clause in this file explicitly sets node 1. It does not read results from the preceding file. To search for other equipment in an application, resolve the starting node and bind its value.

<details>
<summary>Show the full code</summary>

```sql
-- Search both directions. F/R preserves the original relationship direction.
-- By default, traverse only the six domain relations. Include taxonomy edges only when policy permits.
-- Use one named bind parameter for each verified seed ID.
-- Join recursive traversal to document search on Standard TRANSACTION tables.
-- The app checks that depth 2 is within 0..4 and deduplicates seed_id values.
-- Keep LONG keys internally. Serialize only paths using CAST and a 19-digit LPAD.
WITH RECURSIVE
readable_chunks AS (
    SELECT C.chunk_id,C.kb_id,C.document_id,C.document_version,
           C.locator,C.body,D.title,D.source_uri
    FROM M89_G_CHUNK C,
     M89_G_DOCUMENT D
WHERE (C.kb_id=1 AND D.state='PUBLISHED'
      AND C.document_version=D.current_version)
  AND (D.document_id=C.document_id AND D.kb_id=C.kb_id)
),
readable_nodes AS (
    SELECT N.node_id,N.node_kind,N.label
    FROM M89_G_NODE N
    WHERE N.kb_id=1 AND N.state='PUBLISHED'
      AND (N.node_kind='ENTITY' OR ('context'='taxonomy' AND N.node_kind='CLASS'))
      AND EXISTS(
          SELECT 1 FROM M89_G_EVIDENCE NS,
     M89_G_CHUNK C,M89_G_DOCUMENT D
WHERE (NS.target_kind='NODE' AND NS.kb_id=1 AND NS.target_id=N.node_id)
  AND (C.chunk_id=NS.chunk_id AND C.kb_id=NS.kb_id)
  AND (D.document_id=C.document_id AND D.kb_id=C.kb_id
       AND D.state='PUBLISHED' AND D.current_version=C.document_version)
)
),
readable_edges AS (
    SELECT E.edge_id,E.source_id,E.predicate_id,E.target_id,P.code AS predicate_code
    FROM M89_G_EDGE E,
     readable_nodes S,
     readable_nodes T,
     M89_G_NODE P
WHERE (E.kb_id=1 AND E.state='APPROVED'
      AND EXISTS(
          SELECT 1 FROM M89_G_EVIDENCE ES,
     M89_G_CHUNK C,M89_G_DOCUMENT D
WHERE (ES.target_kind='EDGE' AND ES.kb_id=1 AND ES.target_id=E.edge_id)
  AND (C.chunk_id=ES.chunk_id AND C.kb_id=ES.kb_id)
  AND (D.document_id=C.document_id AND D.kb_id=C.kb_id
       AND D.state='PUBLISHED' AND D.current_version=C.document_version)
))
  AND (S.node_id=E.source_id)
  AND (T.node_id=E.target_id)
  AND (P.node_id=E.predicate_id AND P.kb_id=E.kb_id
      AND P.node_kind='RELATION_TYPE' AND P.state='PUBLISHED'
      AND P.source_kind=S.node_kind AND P.target_kind=T.node_kind)
),
seeds AS (
    SELECT N.node_id AS seed_id,CAST(1.0 AS DOUBLE) AS seed_score
    FROM readable_nodes N WHERE N.node_id IN (1)
),
arcs AS (
    SELECT E.edge_id,E.source_id AS from_id,E.target_id AS to_id,
           E.predicate_id,E.predicate_code,'F' AS direction
    FROM readable_edges E
    WHERE E.predicate_code IN ('PART_OF','REQUIRES','APPLIES_TO','SUPPORTS','LIMITED_BY','RELATED_TO')
       OR ('context'='taxonomy' AND E.predicate_code IN ('INSTANCE_OF','SUBCLASS_OF'))
    UNION ALL
    SELECT E.edge_id,E.target_id AS from_id,E.source_id AS to_id,
           E.predicate_id,E.predicate_code,'R' AS direction
    FROM readable_edges E
    WHERE E.predicate_code IN ('PART_OF','REQUIRES','APPLIES_TO','SUPPORTS','LIMITED_BY','RELATED_TO')
       OR ('context'='taxonomy' AND E.predicate_code IN ('INSTANCE_OF','SUBCLASS_OF'))
),
walk(seed_id,node_id,depth,from_id,edge_id,predicate_id,predicate_code,direction,route_key,node_path) AS (
    SELECT S.seed_id,S.seed_id,0,
           CAST(NULL AS LONG),CAST(NULL AS LONG),CAST(NULL AS LONG),
           CAST(NULL AS VARCHAR(64)),CAST(NULL AS VARCHAR(4)),
           CAST('@' AS VARCHAR(1024)),
           CAST('|' || CAST(S.seed_id AS VARCHAR(20)) || '|' AS VARCHAR(1024))
    FROM seeds S

    UNION ALL

    SELECT W.seed_id,A.to_id,W.depth+1,W.node_id,A.edge_id,
           A.predicate_id,A.predicate_code,A.direction,
           CAST(W.route_key || '/' || LPAD(CAST(A.edge_id AS VARCHAR(20)),19,'0')
                || A.direction AS VARCHAR(1024)),
           CAST(W.node_path || CAST(A.to_id AS VARCHAR(20)) || '|' AS VARCHAR(1024))
    FROM walk W,
     arcs A
WHERE (W.depth<2
      AND INSTR(W.node_path,'|' || CAST(A.to_id AS VARCHAR(20)) || '|')=0)
  AND (A.from_id=W.node_id)
),
best_nodes AS (
    SELECT W.*
    FROM walk W
    WHERE NOT EXISTS(
        SELECT 1 FROM walk B
        WHERE B.seed_id=W.seed_id AND B.node_id=W.node_id
          AND (B.depth<W.depth OR
               (B.depth=W.depth AND B.route_key<W.route_key))
    )
),
candidate_routes AS (
    SELECT W.seed_id,W.node_id,W.depth,W.route_key,
           NS.chunk_id,'NODE' AS attachment_kind,
           W.node_id AS attachment_id,NS.evidence_id AS source_ref,NS.quote
    FROM best_nodes W,
     M89_G_EVIDENCE NS,
     readable_chunks C
WHERE (NS.target_id=W.node_id AND NS.target_kind='NODE' AND NS.kb_id=1)
  AND (C.chunk_id=NS.chunk_id)
UNION ALL

    SELECT W.seed_id,W.node_id,W.depth,W.route_key,
           ES.chunk_id,'EDGE' AS attachment_kind,
           W.edge_id AS attachment_id,ES.evidence_id AS source_ref,ES.quote
    FROM walk W,
     M89_G_EVIDENCE ES,
     readable_chunks C
WHERE (ES.target_id=W.edge_id AND ES.target_kind='EDGE' AND ES.kb_id=1)
  AND (C.chunk_id=ES.chunk_id)
),
candidate_keys AS (
    SELECT DISTINCT chunk_id FROM candidate_routes
),
hits AS (
    SELECT R.chunk_id,R.__SEARCH_SCORE AS document_score
    FROM HYBRID_SEARCH(
        TABLE M89_G_CHUNK AS C,
        VECTOR C.embedding,TEXT C.body,
        QUERY_VECTOR TO_VECTOR('[1,0,0]',3),
        QUERY_TEXT 'pump vibration',
        SPACE 'm89-g-chunk-v1',METRIC COSINE,MODE EXACT,
        VECTOR_CANDIDATES 100,TEXT_CANDIDATES 100,
        FILTER(C.kb_id=1 AND C.chunk_id IN (
            SELECT chunk_id FROM candidate_keys
        )),
        TOP_K 3
    ) R
),
picked_routes AS (
    SELECT P.*
    FROM candidate_routes P,
     hits H
WHERE (NOT EXISTS(
        SELECT 1 FROM candidate_routes B
        WHERE B.seed_id=P.seed_id AND B.chunk_id=P.chunk_id
          AND (
              B.depth<P.depth OR
              (B.depth=P.depth AND B.route_key<P.route_key) OR
              (B.depth=P.depth AND B.route_key=P.route_key
               AND B.attachment_kind<P.attachment_kind) OR
              (B.depth=P.depth AND B.route_key=P.route_key
               AND B.attachment_kind=P.attachment_kind AND B.source_ref<P.source_ref)
          )
    ))
  AND (H.chunk_id=P.chunk_id)
),
path_steps AS (
    SELECT P.chunk_id,P.seed_id,P.route_key,
           W.depth AS step_no,W.from_id,W.edge_id,W.predicate_id,W.predicate_code,
           W.node_id AS to_id,W.direction
    FROM picked_routes P,
     walk W
WHERE (W.seed_id=P.seed_id AND W.depth>0
      AND SUBSTR(P.route_key,1,LENGTH(W.route_key))=W.route_key)
),
result_rows AS (
    SELECT 'HIT' AS record_type,H.chunk_id AS hit_chunk_id,H.document_score,
           CAST(NULL AS LONG) AS seed_id,CAST(NULL AS DOUBLE) AS seed_score,
           CAST(NULL AS VARCHAR(1024)) AS path_key,CAST(NULL AS INTEGER) AS step_no,
           CAST(NULL AS LONG) AS from_id,CAST(NULL AS LONG) AS predicate_id,
           CAST(NULL AS VARCHAR(64)) AS predicate_code,CAST(NULL AS LONG) AS to_id,
           CAST(NULL AS VARCHAR(4)) AS direction,CAST(NULL AS LONG) AS edge_id,
           C.chunk_id AS source_chunk_id,C.title,C.source_uri,C.locator,C.body,
           CAST(NULL AS VARCHAR(2048)) AS quote,
           CAST(NULL AS VARCHAR(16)) AS attachment_kind,
           CAST(NULL AS LONG) AS attachment_id,CAST(NULL AS TEXT) AS scope_json
    FROM hits H,
     readable_chunks C
WHERE (C.chunk_id=H.chunk_id)
UNION ALL

    SELECT 'PATH',P.chunk_id,H.document_score,P.seed_id,S.seed_score,
           P.route_key,P.depth,CAST(NULL AS LONG),CAST(NULL AS LONG),
           CAST(NULL AS VARCHAR(64)),P.node_id,CAST(NULL AS VARCHAR(4)),CAST(NULL AS LONG),
           C.chunk_id,C.title,C.source_uri,C.locator,CAST(NULL AS TEXT),
           P.quote,P.attachment_kind,P.attachment_id,CAST(NULL AS TEXT)
    FROM picked_routes P,
     seeds S,
     hits H,
     readable_chunks C
WHERE (S.seed_id=P.seed_id)
  AND (H.chunk_id=P.chunk_id)
  AND (C.chunk_id=P.chunk_id)
UNION ALL

    SELECT 'STEP',P.chunk_id,H.document_score,P.seed_id,S.seed_score,
           P.route_key,P.step_no,P.from_id,P.predicate_id,P.predicate_code,P.to_id,
           P.direction,P.edge_id,CAST(NULL AS LONG),CAST(NULL AS VARCHAR(256)),
           CAST(NULL AS VARCHAR(1024)),CAST(NULL AS VARCHAR(256)),CAST(NULL AS TEXT),
           CAST(NULL AS VARCHAR(2048)),CAST(NULL AS VARCHAR(16)),CAST(NULL AS LONG),E.scope_json
    FROM path_steps P,
     seeds S,
     hits H,M89_G_EDGE E
WHERE (S.seed_id=P.seed_id)
  AND (H.chunk_id=P.chunk_id)
  AND (E.edge_id=P.edge_id AND E.kb_id=1)
UNION ALL

    SELECT 'EDGE_SOURCE',P.chunk_id,H.document_score,P.seed_id,S.seed_score,
           P.route_key,P.step_no,P.from_id,P.predicate_id,P.predicate_code,P.to_id,
           P.direction,P.edge_id,C.chunk_id,C.title,C.source_uri,C.locator,C.body,ES.quote,
           CAST(NULL AS VARCHAR(16)),CAST(NULL AS LONG),E.scope_json
    FROM path_steps P,
     seeds S,
     hits H,
     M89_G_EVIDENCE ES,M89_G_EDGE E,
     readable_chunks C
WHERE (S.seed_id=P.seed_id)
  AND (H.chunk_id=P.chunk_id)
  AND (ES.target_id=P.edge_id AND ES.target_kind='EDGE' AND ES.kb_id=1)
  AND (C.chunk_id=ES.chunk_id)
  AND (E.edge_id=P.edge_id AND E.kb_id=1)
)
SELECT *
FROM result_rows
ORDER BY document_score DESC,hit_chunk_id,seed_id,path_key,record_type,step_no,source_chunk_id;
```

</details>


### How to Read the Result {#how-to-read-the-result}

| record_type | Meaning |
|---|---|
| HIT | The retrieved document chunk and its score |
| PATH | The connection reason that selected that document, with the source citation |
| STEP | The representative path's relationship ID, both endpoints, predicate, F/R, and scope_json |
| EDGE_SOURCE | The exact citation and source locator backing each relationship |

### Why passages 201 and 202 match {#why-passages-201-and-202-match}

| Passage returned | Representative path | Source to check |
|---|---|---|
| 201 | Directly from pump 1 at depth 0 | `paragraph-201` in `lab:pump` states that the bearing is part of the pump. |
| 202 | Pump 1 → bearing 2 → bearing vibration 3 at depth 2 | `paragraph-202` in `lab:pump` links the bearing and the vibration inspection procedure. |

For passage 202, the first `STEP` is `R` on edge 101. It follows `Bearing PART_OF Pump` in reverse from the pump to the bearing. The second step is `F` on edge 102, from the bearing to bearing vibration. The `EDGE_SOURCE` rows identify the supporting passages 201 and 202. Match rows by `hit_chunk_id`, path, and step number. Display order alone cannot identify the connections.

There are **two HIT rows, 201 and 202**. Each other chunk is excluded for a different reason.

- 203 is a published current version, but it has no graph connection, so it drops out of the **graph candidates**.
- 204 is unpublished and 205 is an older version, so they drop out on the **state and version conditions**.

The query returns eight rows. Each passage has one `HIT` and one `PATH`. Only passage 202 needs two steps and therefore has two `STEP` and two `EDGE_SOURCE` rows. That gives two rows for 201 and six for 202. `TOP_K=3` limits document candidates. The path and evidence rows are additional.

The **order** in which Top-K is applied changes the result. If you apply the document Top-K after joining the paths and evidence, one document with a lot of evidence can take all the top slots and push other documents out.

That is why this SQL selects the documents with Top-K first and joins their representative paths and relationship evidence afterwards.

`scope_json` is an application field for holding a proposition's scope, conditions, polarity, contrasting source, and so on. Storing a value does not make the conditions be evaluated logically on its own.

### Check access and document revisions {#check-access-and-document-revisions}

For `kb_id=1` this SQL checks published nodes and relationship types, approved edges, and current versions of published documents. The example has no per-user access list. Membership in `kb_id=1` alone is insufficient to grant a user access to every document in it.

- **When selecting starting candidates**, read only nodes and aliases the user may see.
- **When building paths**, check site and access permissions for the source and destination nodes, edges, and supporting documents. Omit an edge if all of its supporting documents are inaccessible.
- Apply the same access rules **before searching and before returning citations**. See [Use FILTER inside search functions](/dbms/ai-search/search-indexes/#permissions-and-business-filters).

Read consistency is guaranteed only within **one statement**. The recursion, source candidates, and search contained in this single SQL statement share the same read point.

By contrast, **several statements the application runs separately** — the starting-concept discovery SQL, the main search SQL, and an additional proposition SQL — **are not one snapshot.**

When the graph result is empty and you fall back to a full document search, keep the same permission conditions and label the evidence origin as either GRAPH or DIRECT.
