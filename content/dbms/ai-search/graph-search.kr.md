---
type: dbms
title: 관계로 후보를 좁히는 Hybrid 검색
weight: 60
nextstep: ai-search/ollama
toc: true
description: “P-101의 진동을 점검하려면?”이라는 질문에서 출발해 설비의 관련 문서와 그 문서에 도달한 경로를 반환합니다.
aliases:
  - /dbms/ai-search-graphrag/graph-search/
  - /dbms-9.0/ai-search-graphrag/graph-search/
---

{{< dbms_since "v9.0.0" >}}

[그래프 테이블 5개 준비](/kr/dbms/ai-search/knowledge-model/#setup)를 한 번 마친 뒤 두 조회 파일을 실행하세요.
첫 파일은 펌프를 찾고 직접 검색한 결과를 보여 줍니다. 두 번째 파일은 펌프와 관계가 확인된 문단만 남깁니다.
두 파일 모두 데이터를 변경하지 않으며 별도 임베딩 모델이 필요하지 않습니다.

{{< dbms-path "펌프 진동 질문의 후보 범위" "문단 5개" "공개된 현재 문단 3개" "펌프에 연결된 문단 2개" "경로와 근거 포함 8행" >}}

## 답변에 남겨야 할 근거

| 정보 | 사용자가 확인할 내용 |
|---|---|
| 시작 노드 | 질문의 P-101과 같은 지식베이스의 장비인지 확인 |
| 경로 | 부품이나 증상으로 이어지는 관계와 탐색 방향 대조 |
| 원문 | 해당 문장의 제목, 개정 버전과 문단 위치 확인 |

관련 후보를 찾을 수 없으면 [검색 실패 진단](/kr/dbms/ai-search/troubleshooting/)에서 노드 상태와 필터부터 확인하세요.

<a id="시작-노드-선택"></a>

## 시작 노드 선택 {#seed}

[그래프 실습 데이터](/kr/dbms/ai-search/knowledge-model/)를 먼저 준비합니다. 관계로 문서 후보를 좁힌 다음 Hybrid 검색으로 순위를 결정합니다.

실제 사용자 질문에는 node_id가 들어 있지 않습니다. 시작 개념은 앱이 다음 순서로 찾습니다.

1. LLM이나 식별자 추출로 질문에서 용어 후보를 뽑습니다.
2. DB의 정규 이름과 별칭에 그 후보가 있는지 확인합니다.
3. 정확히 일치하는 표현이 없으면 개념 설명에 대한 벡터 검색과 BM25 검색으로 후보를
   보충합니다.

3단계에서 얻은 검색 점수는 순위를 정하는 값이며 정답 확률이 아닙니다.

다음 세 SQL은 각각 별칭 확인, 개념 Hybrid 검색, 그래프 제한 없는 문서 Hybrid 검색입니다. 예제의 질문 벡터는 합성 `[1,0,0]`입니다.

[89_graph_seeds.sql 다운로드](/assets/dbms-9.0/89_graph_seeds.sql)

```bash
machsql -s "$M89_HOST" -P "$M89_PORT" -u "$M89_USER" \
  -p "$M89_PASSWORD" -f 89_graph_seeds.sql
```

출력은 세 결과 집합입니다. 먼저 별칭 하나를 확인한 뒤, 개념과 원문 검색에서 각각 세 행을 읽습니다.
`M89_G_NODE`나 `M89_G_CHUNK`를 찾을 수 없다면 처음 설정한 서버·DB·소유자와 일치하는지 확인하세요.

<details>
<summary>전체 코드 보기</summary>

```sql
-- 정규 이름/별칭 확인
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
-- 별칭 매칭. 먼저 정확한 코드와 별칭을 조회한다.
-- alias_key는 앱이 적재 때와 같은 NFC/대소문자 정책으로 정규화한 값이다.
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

-- 질문 벡터/텍스트로 개념 검색
-- 이름이 질문에 없어도 질문 전체로 개념과 개체 설명을 검색한다.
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

-- 그래프 제한 없이 직접 문서 검색. 그래프 제한과 무관한 결과임을 별도 표시한다.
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

- 별칭 `p101`은 정규 ENTITY 노드 1을 가리키고 match_method는 `EXACT_ALIAS`입니다.
- 개념 검색 예제의 반환 ID는 1(펌프), 3(베어링 진동), 4(진동 점검 절차)입니다. ENTITY만 후보로 삼습니다. 같은 테이블에 있는 ALIAS와 RELATION_TYPE 행은
  업무 개념처럼 순위에 섞이지 않습니다.
- 직접 문서 검색은 공개, 현재 버전 조건을 만족하는 201, 202, 203을 반환합니다. 그래프 연결이 없는 모터 청크 203도 검색 범위에 들어갑니다.
- 미공개 204와 이전 버전 205는 직접 검색에서도 제외됩니다.

저장할 때와 질문할 때 같은 모델, revision, 전처리, 정규화와 SPACE의 벡터를 사용해야 합니다.
이 절의 3차원 합성 벡터를 실제 BGE-M3의 1024차원 벡터와 섞지 마십시오.

`TO_VECTOR`는 숫자 배열이 적힌 텍스트를 VECTOR로 바꾸는 함수입니다. 문장을 임베딩하지
않습니다.

<a id="관계-후보와-hybrid-검색"></a>

## 관계 후보와 Hybrid 검색 {#evidence}

그래프를 따라 찾은 원문 ID를 `HYBRID_SEARCH`의 FILTER에 전달하면 **두 검색 분기가 Top-N을
뽑기 전에** 후보가 제한됩니다.

이 예제는 값을 모두 고정해 두었습니다. 시작점은 펌프 1, 최대 깊이는 2, 문서 Top-K는 3입니다.
실제 앱은 검증한 시작점, 업무 범위, 깊이, 질문 벡터를 바인딩해서 넘깁니다.

| CTE | 하는 일 |
|---|---|
| readable_chunks | 공개 문서의 현재 버전 청크 |
| readable_nodes / readable_edges | 현재 원문 근거가 있는 게시 노드 및 승인 관계와 술어 타입 확인 |
| seeds / arcs / walk | 시작점, 양방향 관계, 깊이, 경로, 순환 조건 |
| best_nodes | 시작점별 도달 노드의 대표 경로 |
| candidate_routes / candidate_keys | 연결 이유와 구분되는 문서 후보 집합 |
| hits | 후보 안에서 Hybrid Top-K |
| picked_routes / path_steps | 최종 문서의 대표 경로와 단계 |
| result_rows | HIT/PATH/STEP/EDGE_SOURCE를 같은 결과 집합으로 반환 |

다음은 그래프 탐색부터 문서 검색과 근거 반환까지 한 문장으로 수행하는 전체 SQL입니다.
길지만 생략한 부분이 없으므로 `89_graph_rag.sql`로 저장해 그대로 실행할 수 있습니다.


[89_graph_rag.sql 다운로드](/assets/dbms-9.0/89_graph_rag.sql)

```bash
machsql -s "$M89_HOST" -P "$M89_PORT" -u "$M89_USER" \
  -p "$M89_PASSWORD" -f 89_graph_rag.sql
```

이 파일의 `seeds`는 노드 1을 직접 지정합니다. 앞 파일의 결과를 자동으로 받아 실행하는 구조가 아니므로
앱에서 다른 설비를 검색하려면 시작 노드 확인과 값 바인딩이 모두 필요합니다.

<details>
<summary>전체 코드 보기</summary>

```sql
-- 양방향 문맥 탐색이며 F/R은 원래 관계 방향을 보존한다.
-- 기본 context는 6개 도메인 관계만 탐색한다. 분류 확장은 명시적 taxonomy 정책에서 허용한다.
-- seed 자리표시는 검증된 ID 개수에 맞춰 named bind로만 확장한다.
-- Standard TRANSACTION: 재귀 탐색과 원문 검색을 연결한다.
-- 2는 앱에서 0..4로 검사한다. seed_id 중복은 앱에서 제거한다.
-- 내부 키는 LONG. 경로에서만 명시적 CAST와 19자리 LPAD로 직렬화한다.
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


### 결과를 읽는 방법

| record_type | 의미 |
|---|---|
| HIT | 검색된 문서 청크와 점수 |
| PATH | 해당 문서를 선택한 연결 이유와 원문 인용 |
| STEP | 대표 경로의 관계 ID, 양 끝점, 술어, F/R, scope_json |
| EDGE_SOURCE | 각 관계를 뒷받침하는 정확 인용과 원문 위치 |

### 문단 201과 202의 연결 이유

| 조회된 문단 | 대표 경로 | 확인할 원문 |
|---|---|---|
| 201 | 펌프 1에서 바로 도달. 깊이 0 | `lab:pump`의 `paragraph-201`. 베어링은 펌프의 일부 |
| 202 | 펌프 1 → 베어링 2 → 베어링 진동 3. 깊이 2 | `lab:pump`의 `paragraph-202`. 베어링과 진동 점검 절차의 관계 |

`STEP`에서 202번 문단의 첫 단계는 관계 101의 `R`입니다. 원래 `베어링 PART_OF 펌프`를
펌프에서 베어링으로 거꾸로 따라간 경로입니다. 두 번째는 관계 102의 `F`로, 베어링에서
베어링 진동으로 이동합니다. `EDGE_SOURCE`에는 각각의 근거인 201번과 202번 문단이 표시됩니다.
표시 순서만 보고 행을 연결하지 말고 `hit_chunk_id`와 경로, 단계 번호를 대조하세요.

이 실습에서는 **HIT가 201과 202 두 개**입니다. 나머지 청크가 빠진 이유는 서로 다릅니다.

- 203은 공개된 현재 버전이지만 그래프 연결이 없어서 **그래프 후보**에서 빠집니다.
- 204는 미공개, 205는 이전 버전이라 **상태와 버전 조건**에서 빠집니다.

전체 결과는 8행입니다. `HIT`와 `PATH`는 각 두 행입니다. `STEP`과 `EDGE_SOURCE`는
두 단계로 연결된 202번에만 두 행씩 있습니다. 따라서 201번 관련 2행, 202번 관련 6행입니다. `TOP_K=3`은 문서 후보 수를 제한하는 값이지, 결과 집합 전체를 3행으로
줄이는 값이 아닙니다.

Top-K를 적용하는 **순서**가 결과를 바꿉니다. 경로와 근거를 JOIN한 뒤에 문서 Top-K를
적용하면, 근거가 많은 한 문서가 상위를 모두 차지해 다른 문서가 빠질 수 있습니다.

그래서 이 SQL은 문서를 먼저 Top-K로 선택하고, 그 문서의 대표 경로와 관계 근거를 나중에
연결합니다.

`scope_json`은 명제의 범위, 조건, 극성, 대조 원문 등을 담아 두는 앱 필드입니다. 값을
저장했다고 조건의 논리 판정이 자동으로 수행되지는 않습니다.

### 업무 권한과 원문 개정 확인

이 SQL은 `kb_id=1`인 자료에서 게시한 노드와 관계 유형, 승인한 관계, 게시 문서의
현재 버전을 확인합니다. 예제에는 사용자별 접근 목록이 없습니다. `kb_id=1`만으로 현재 사용자가
그 안의 모든 문서를 읽어도 된다고 판단할 수 없습니다.

- **시작 후보**를 고를 때부터 사용자에게 공개할 수 있는 노드와 별칭만 읽습니다.
- **경로를 만들 때** 출발점·도착점, 관계와 그 근거 문서의 사업장 및 접근 권한을 확인합니다.
  읽을 수 없는 문서를 근거로만 존재하는 관계는 경로에서도 제외합니다.
- **검색 전과 인용 반환 전**에 같은 허용 기준을 적용합니다.
  [검색 함수 안에 FILTER를 넣는 방법](/kr/dbms/ai-search/search-indexes/#권한과-업무-필터)을 확인하세요.

읽기 일관성은 **한 문장** 안에서만 보장됩니다. 이 SQL 하나에 들어 있는 재귀, 원문 후보,
검색은 같은 읽기 시점을 공유합니다.

반면 시작 개념 발견 SQL, 본 검색 SQL, 추가 명제 SQL처럼 **앱이 나눠 실행한 여러 문장은 하나의
snapshot이 아닙니다.**

그래프 결과가 비어 전체 문서 검색으로 보완할 때도 같은 권한 조건을 유지하고, 근거의 출처를
GRAPH와 DIRECT로 구분해 표시합니다.
