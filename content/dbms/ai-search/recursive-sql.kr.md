---
type: dbms
title: 재귀 SQL로 설비 관계 따라가기
weight: 50
nextstep: ai-search/graph-search
toc: true
description: 베어링 노드에서 시작해 연결된 설비와 증상을 찾고 같은 노드를 다시 방문하는 상황을 처리합니다.
aliases:
  - /dbms/ai-search-graphrag/recursive-sql/
  - /dbms-9.0/ai-search-graphrag/recursive-sql/
---

{{< dbms_since "v9.0.0" >}}

## 결과의 단위를 먼저 선택

처음이라면 [그래프 테이블 5개 준비](/kr/dbms/ai-search/knowledge-model/#setup)를 먼저 마치세요.
테이블이 없어도 숫자 1부터 5까지 만드는 첫 SELECT는 사용할 수 있습니다.

도달한 **노드 목록**에는 ID만 넣어 중복을 제거합니다. **각 경로**가 필요하다면 같은 노드에 다른 경로로 도착할 수 있으므로 깊이와 순환 제외 조건을 함께 지정합니다.

[베어링에서 노드 세 개 찾기](/kr/dbms/cookbook/graph/) · [계층 탐색 후 TAG 조인](/kr/dbms/cookbook/building/)

## 탐색의 기본 구조

재귀 CTE는 직전 반복의 결과를 다음 반복의 입력으로 사용합니다.

아래 도식에서 `cte_name`은 한 문장 안에서만 사용하는 중간 결과의 이름입니다.
첫 SELECT는 출발점, 두 번째 SELECT는 다음 단계로 갈 방법을 정합니다.

```sql
WITH RECURSIVE cte_name(col1, col2) AS (
    -- 첫 작업 집합: anchor
    SELECT ...
    UNION ALL
    -- 직전 작업 집합을 읽는 recursive term
    SELECT ... FROM cte_name ... WHERE ...
)
SELECT ... FROM cte_name;
```

위 블록의 `...`는 문법 설명용이며 그대로 실행하지 않습니다. 다음 숫자 예제부터 실행 가능한 SQL입니다.

1. anchor를 실행해 첫 작업 집합을 만듭니다.
2. 재귀 term이 직전 작업 집합을 읽어 다음 작업 집합을 만듭니다.
3. 다음 작업 집합이 비면 종료합니다.
4. 최종 SELECT가 누적 결과를 읽습니다. 표시 순서가 필요하면 최종 `ORDER BY`를 지정합니다.

| 연결 연산 | 동작 | 순환에서 주의할 점 |
|---|---|---|
| `UNION` | 이미 누적한 **전체 출력 튜플**과 같은 행은 다시 추가하지 않음 | node_id만 출력하면 같은 노드의 재방문이 제거됨 |
| `UNION ALL` | 중복을 그대로 추가 | 깊이, 방문 경로, 업무 조건으로 종료를 작성해야 함 |

중복 제거는 **출력 튜플 전체**를 기준으로 합니다. 그래서 `UNION`에 `(node_id,depth)`를
출력하면 `(2,0)`과 `(2,2)`는 서로 다른 튜플로 남습니다. 깊이가 계속 늘어나는 순환은
`UNION`을 썼다고 자동으로 끝나지 않습니다.

NULL도 중복 제거의 대상입니다. 타입을 지정하지 않은 NULL보다 `CAST(NULL AS LONG)`처럼
타입을 명시하는 편이 안전합니다.

anchor와 재귀 term은 열 수와 순서를 맞추고 타입이 호환되게 작성합니다. 문자열 경로와
DECIMAL은 아래 예제처럼 양쪽의 폭과 정밀도를 함께 명시합니다.

한 문장에서 같은 재귀 CTE를 여러 번 읽으면 그 producer의 결과를 공유합니다. 일반 비재귀
CTE까지 항상 한 번만 물리화된다는 뜻은 아닙니다.

## 관계 탐색 실습

[89_recursive_queries.sql 다운로드](/assets/dbms-9.0/89_recursive_queries.sql)

`89_graph_setup.sql`을 실행한 DB와 같은 계정으로 연결합니다.
아래 파일은 SELECT 여덟 개를 묶었으므로 테이블을 다시 만들 필요 없이 여러 번 실행할 수 있습니다.

```bash
machsql -s "$M89_HOST" -P "$M89_PORT" -u "$M89_USER" \
  -p "$M89_PASSWORD" -f 89_recursive_queries.sql
```

[기존 파일명 example-4-1.sql](/assets/dbms-9.0/example-4-1.sql)도 같은 SQL입니다. 둘 중 한 파일만 사용하세요.

`UNION`을 쓰는 순방향 예제에서 베어링 2는 관계 101과 105 양쪽으로 펌프 1에
도달합니다. 결과가 노드 ID뿐이면 1이 한 번만 보입니다. `UNION ALL`을 쓰고 깊이를
제한한 예제에서는 각 경로가 살아 있어 깊이 1에서 펌프가 두 번 보입니다.

이 절의 짧은 예제는 탐색 규칙을 보여 줍니다. [관계 검색](/kr/dbms/ai-search/graph-search/)에는
문서의 공개 상태와 현재 버전을 확인하는 조건이 추가됩니다.
두 실습 모두 실제 사업장과 사용자별 ACL은 앱에서 따로 적용해야 합니다.

<details>
<summary>전체 코드 보기</summary>

```sql
-- 1. 모델/테이블 없이 숫자 반복
WITH RECURSIVE R(N) AS (
 SELECT CAST(1 AS LONG)
 UNION ALL SELECT N+1 FROM R WHERE N<5
) SELECT N FROM R ORDER BY N;

-- 2. 베어링 2에서 순방향: 1,2,3. 중복 edge와 2↔3 순환을 UNION이 제거한다.
WITH RECURSIVE R(NODE_ID) AS (
 SELECT node_id FROM M89_G_NODE WHERE kb_id=1 AND node_id=2
 UNION
 SELECT E.target_id FROM M89_G_EDGE E,R
 WHERE E.kb_id=1 AND E.state='APPROVED' AND E.source_id=R.node_id
) SELECT NODE_ID FROM R ORDER BY NODE_ID;

-- 3. UNION ALL의 깊이 제한: 깊이 0/1/2에 1/3/1행
WITH RECURSIVE R(NODE_ID,DEPTH) AS (
 SELECT node_id,CAST(0 AS LONG) FROM M89_G_NODE WHERE kb_id=1 AND node_id=2
 UNION ALL
 SELECT E.target_id,R.depth+1 FROM M89_G_EDGE E,R
 WHERE E.kb_id=1 AND E.state='APPROVED' AND E.source_id=R.node_id AND R.depth<2
) SELECT DEPTH,COUNT(*) AS ROWS_AT_DEPTH FROM R GROUP BY DEPTH ORDER BY DEPTH;

-- 4. 빈 anchor: 0행
WITH RECURSIVE R(NODE_ID) AS (
 SELECT node_id FROM M89_G_NODE WHERE kb_id=1 AND node_id=999
 UNION SELECT E.target_id FROM M89_G_EDGE E,R
 WHERE E.kb_id=1 AND E.state='APPROVED' AND E.source_id=R.node_id
) SELECT COUNT(*) AS REACHABLE FROM R;

-- 5. 같은 재귀 결과를 두 consumer에서 사용
WITH RECURSIVE R(N) AS (
 SELECT CAST(1 AS LONG) UNION ALL SELECT N+1 FROM R WHERE N<3
) SELECT A.N AS A,B.N AS B FROM R A,R B WHERE A.N=B.N ORDER BY A.N;

-- 6. DECIMAL의 precision/scale을 명시
WITH RECURSIVE R(N) AS (
 SELECT CAST(1 AS DECIMAL(12,2))
 UNION ALL SELECT CAST(N+0.25 AS DECIMAL(12,2)) FROM R WHERE N<1.50
) SELECT N FROM R ORDER BY N;

-- 7. 양방향 탐색: node 재방문 차단 + 원래 edge 방향 F/R 보존
WITH RECURSIVE
ARCS AS (
 SELECT edge_id,source_id AS from_id,target_id AS to_id,'F' AS direction
 FROM M89_G_EDGE WHERE kb_id=1 AND state='APPROVED'
 UNION ALL
 SELECT edge_id,target_id AS from_id,source_id AS to_id,'R' AS direction
 FROM M89_G_EDGE WHERE kb_id=1 AND state='APPROVED'
),
W(NODE_ID,DEPTH,NODE_PATH,EDGE_PATH) AS (
 SELECT node_id,CAST(0 AS LONG),
        CAST('|' || CAST(node_id AS VARCHAR(20)) || '|' AS VARCHAR(1024)),
        CAST('@' AS VARCHAR(1024))
 FROM M89_G_NODE WHERE kb_id=1 AND node_id=1
 UNION ALL
 SELECT A.to_id,W.depth+1,
        CAST(W.node_path || CAST(A.to_id AS VARCHAR(20)) || '|' AS VARCHAR(1024)),
        CAST(W.edge_path || '/' || CAST(A.edge_id AS VARCHAR(20)) || A.direction AS VARCHAR(1024))
 FROM W,ARCS A
 WHERE A.from_id=W.node_id AND W.depth<2
   AND INSTR(W.node_path,'|' || CAST(A.to_id AS VARCHAR(20)) || '|')=0
)
SELECT NODE_ID,DEPTH,NODE_PATH,EDGE_PATH FROM W ORDER BY DEPTH,NODE_ID,EDGE_PATH;

-- 8. 역방향 PART_OF만 조회: 펌프1과 그 구성품2
WITH RECURSIVE R(NODE_ID) AS (
 SELECT node_id FROM M89_G_NODE WHERE kb_id=1 AND node_id=1
 UNION
 SELECT E.source_id FROM R,M89_G_EDGE E
 WHERE E.kb_id=1 AND E.state='APPROVED' AND E.predicate_id=1001 AND E.target_id=R.node_id
) SELECT NODE_ID FROM R ORDER BY NODE_ID;
```

</details>

### 결과 확인

| 예제 | 확인할 결과 |
|---|---|
| 숫자 반복 | 1,2,3,4,5 |
| 순방향 UNION | 노드 1,2,3. 평행 edge와 2↔3 순환이 누적 중복으로 제거됨 |
| 깊이 2의 UNION ALL | 깊이 0/1/2의 행 수는 1/3/1. 같은 노드의 여러 경로를 유지함 |
| 없는 시작점 999 | COUNT=0 |
| 두 consumer | (1,1),(2,2),(3,3) |
| DECIMAL | 1,1.25,1.5. DECIMAL(12,2) 도메인 유지 |
| 양방향 경로 | 9개 경로, 서로 다른 노드는 1, 2, 3, 4. 한 경로 안의 노드 재방문 없음 |
| 역방향 PART_OF | 펌프 1과 구성품 2 |

깊이별 합계가 5행(1+3+1)인 예제에서 SQL이 최종 반환하는 행은 **깊이별 집계 3행**입니다.
[Python 준비문](/kr/dbms/ai-search/application-integration/)은 집계 전의 각 행을 읽으므로
같은 깊이 제한에서 5행을 받습니다. 노드 수와 경로 수, 집계 결과 행 수를 구분하세요.

NODE_PATH를 `|1|`처럼 구분자로 감싸 두면 1과 11을 혼동하지 않습니다. `INSTR` 검사는 현재
경로 안의 재방문만 막고, 서로 다른 경로로 같은 노드에 도달하는 것은 그대로 둡니다.

EDGE_PATH에는 관계 ID와 함께 원래 방향을 `F` 또는 `R`로 남깁니다.

`F`는 저장된 source→target 방향으로, `R`은 그 반대 방향으로 **탐색했다는 표시**입니다.
`R`로 이동했다는 것이 원래 명제의 의미를 뒤집는다는 뜻은 아닙니다.

예를 들어 펌프에서 베어링으로 역방향 이동해도 원문 명제는 여전히 `베어링 PART_OF 펌프`입니다.

최단 경로를 하나만 보여 주려면 최종 결과에서 깊이와 안정된 경로 키를 기준으로 대표를
고릅니다. 최단 노드 하나를 찾는 일과 모든 경로를 열거하는 일은 비용과 결과가 다릅니다.

[관계 검색](/kr/dbms/ai-search/graph-search/)은 이 방식으로 문서별 대표 경로를 선택합니다.
