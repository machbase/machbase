---
type: docs
title: '11.6 GraphRAG Search Using Relationships'
weight: 60
toc: true
aliases:
  - /dbms-8.9/ai-search-graphrag/graph-search/
---

{{< dbms_since "v8.9.0" >}}

Prepare the [graph exercise data](../knowledge-model/) first. Narrow the document candidates by
relationship, then decide the ranking with a Hybrid search.

A real user question does not contain a node_id. The application finds the starting concept in
this order.

1. Extract term candidates from the question with an LLM or identifier extraction.
2. Check whether those candidates exist among the canonical names and aliases in the DB.
3. When there is no exact match, top up the candidates with a vector search and a BM25 search
   over the concept descriptions.

The search scores obtained in step 3 order the ranking; they are not probabilities of being
correct.

The three SQL statements below are, in order, an alias check, a Hybrid search over concepts, and
a Hybrid search over documents without a graph restriction. The question vector in the example is
the synthetic `[1,0,0]`.

[Download the full code: 89_graph_seeds.sql](/assets/dbms-8.9/89_graph_seeds.sql)

<details>
<summary>Show the full code</summary>

```sql
-- Canonical name and alias check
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
-- Alias matching. Look up the exact code and alias first.
-- alias_key is normalized by the application with the same NFC and case policy used at load time.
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

-- Concept search by question vector and text
-- Even when the name is absent from the question, search concept and entity descriptions with the whole question.
SELECT R.node_id,R.node_kind,R.label,R.description,
       R.__SEARCH_VECTOR_DISTANCE,R.__SEARCH_TEXT_SCORE,
       R.__SEARCH_SCORE AS seed_score,'HYBRID' AS match_method
FROM HYBRID_SEARCH(
    TABLE M89_G_NODE AS N,
    VECTOR N.embedding,TEXT N.search_text,
    QUERY_VECTOR TO_VECTOR('[1,0,0]',3),
    QUERY_TEXT '펌프 진동',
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

-- Direct document search without a graph restriction. Label the result separately as unrelated to the graph restriction.
SELECT R.chunk_id,R.body,R.document_id,R.document_version,R.locator,
       D.title,D.source_uri,R.__SEARCH_SCORE AS document_score
FROM HYBRID_SEARCH(
    TABLE M89_G_CHUNK AS C,VECTOR C.embedding,TEXT C.body,
    QUERY_VECTOR TO_VECTOR('[1,0,0]',3),QUERY_TEXT '펌프 진동',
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

- The alias `p101` points at canonical ENTITY node 1, and match_method is `EXACT_ALIAS`.
- The concept search takes only ENTITY rows as candidates. The ALIAS and RELATION_TYPE rows in
  the same table are not mixed into the ranking as if they were business concepts.
- The direct document search returns 201, 202, and 203, which satisfy the published and
  current-version conditions. Motor chunk 203, which has no graph connection, is also within the
  search scope.
- Unpublished 204 and older-version 205 are excluded from the direct search as well.

You must use vectors from the same model, revision, preprocessing, normalization, and SPACE both
when storing and when asking. Do not mix this section's 3-dimensional synthetic vectors with real
1024-dimensional BGE-M3 vectors.

`TO_VECTOR` is a function that converts text holding a numeric array into a VECTOR. It does not
embed a sentence.

## Relationship Candidates and Hybrid Search

Passing the source IDs found along the graph into the FILTER of `HYBRID_SEARCH` restricts the
candidates **before either search branch picks its Top-N**.

Every value in this example is fixed. The start point is pump 1, the maximum depth is 2, and the
document Top-K is 3. A real application binds and passes a validated start point, business scope,
depth, and question vector.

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

Below is the complete SQL that performs everything from graph traversal through document search
to returning the evidence in a single statement. It is long, but nothing is elided, so you can
save it as `89_graph_rag.sql` and run it as is.


[Download the full code: 89_graph_rag.sql](/assets/dbms-8.9/89_graph_rag.sql)

<details>
<summary>Show the full code</summary>

```sql
-- Bidirectional context traversal; F/R preserves the original relationship direction.
-- The default context traverses only the 6 domain relationships. Classification expansion is allowed under an explicit taxonomy policy.
-- Expand the seed placeholders only with named binds matching the number of validated IDs.
-- Standard TRANSACTION: connects recursive traversal with source search.
-- The 2 is validated as 0..4 by the application. Duplicate seed_id values are removed by the application.
-- Internal keys are LONG. Only in the path are they serialized with an explicit CAST and a 19-digit LPAD.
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
        QUERY_TEXT '펌프 진동',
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


### How to Read the Result

| record_type | Meaning |
|---|---|
| HIT | The retrieved document chunk and its score |
| PATH | The connection reason that selected that document, with the source citation |
| STEP | The representative path's relationship ID, both endpoints, predicate, F/R, and scope_json |
| EDGE_SOURCE | The exact citation and source locator backing each relationship |

In this fixture there are **two HITs, 201 and 202**. The remaining chunks are missing for
different reasons.

- 203 is a published current version, but it has no graph connection, so it drops out of the
  **graph candidates**.
- 204 is unpublished and 205 is an older version, so they drop out on the **state and version
  conditions**.

The whole result is 8 rows, with each of the four record types taking 2 (HIT 2, PATH 2, STEP 2,
EDGE_SOURCE 2). `TOP_K=3` limits the number of document candidates; it does not reduce the entire
result set to 3 rows.

The **order** in which Top-K is applied changes the result. If you apply the document Top-K after
joining the paths and evidence, one document with a lot of evidence can take all the top slots
and push other documents out.

That is why this SQL selects the documents with Top-K first and joins their representative paths
and relationship evidence afterwards.

`scope_json` is an application field for holding a proposition's scope, conditions, polarity,
contrasting source, and so on. Storing a value does not make the conditions be evaluated
logically on its own.

This exercise reads only the same KB and leaves out a business ACL table. A real service must
apply the tenant and ACL conditions to all three permission points as well: the graph, the
sources, and the search candidates.

Read consistency is guaranteed only within **one statement**. The recursion, source candidates,
and search contained in this single SQL statement share the same read point.

By contrast, **several statements the application runs separately** — the starting-concept
discovery SQL, the main search SQL, and an additional proposition SQL — **are not one snapshot.**

When the graph result is empty and you fall back to a full document search, keep the same
permission conditions and label the evidence origin as either GRAPH or DIRECT.
