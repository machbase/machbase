---
type: dbms-v2
toc: true
title: 베어링에서 관련 펌프와 점검 근거 추적
weight: 230
description: 정비 질문에 장비 일련번호가 빠져 있어도 부품과 연결된 설비 및 증상을 탐색할 수 있습니다.
nextstep: cookbook/storage-limit
---

{{< dbms_since "v9.0.0" >}} Standard

{{< v2-figure "rag" >}}

## 입력과 실행 조건

[그래프 테이블과 입력 준비](/assets/dbms-9.0/89_graph_setup.sql)로 `M89_G_` 테이블을 한 번 만듭니다.
지식베이스 1의 2번 노드에서 출발해 승인된 관계를 따라갑니다.
마지막에 게시된 노드만 결과로 표시합니다.

## 실행 SQL

[이 예제의 SQL](/assets/dbms-v2/cookbook/graph.sql)

```sql
WITH RECURSIVE related(id) AS (
    SELECT node_id FROM M89_G_NODE WHERE kb_id = 1 AND node_id = 2
    UNION
    SELECT e.target_id FROM M89_G_EDGE e, related r
    WHERE e.kb_id = 1 AND e.state = 'APPROVED' AND e.source_id = r.id
)
SELECT n.node_id, n.label
FROM M89_G_NODE n JOIN related r ON n.node_id = r.id
WHERE n.kb_id = 1 AND n.state = 'PUBLISHED'
ORDER BY n.node_id;
```

## 결과 해석

| 노드 ID | 이름 |
|---:|---|
| 1 | 펌프 P-101 |
| 2 | 베어링 |
| 3 | 베어링 진동 |

이 예제는 처음 노드 2를 포함합니다. 중복 연결과 순환이 있어도 `UNION`이 전체 행인 노드 ID를 중복 제거합니다.
깊이를 추가하면 같은 노드도 다른 행이 되므로 별도의 깊이 제한이나 이미 방문한 노드 검사가 필요합니다.

## 내 데이터에 적용할 때

`PUBLISHED` 조건은 최종 목록에만 적용됩니다. 게시 전 노드를 경유해서도 안 되는 업무에서는
시작 노드와 각 단계의 도착 노드에서 모두 게시 상태와 읽기 권한을 검사해야 합니다.

이름이 일치해도 정비 방법은 달라질 수 있습니다. 연결의 방향, 지식베이스, 게시 상태와 최신 근거 문단을 함께 확인합니다.

[관계에서 원문 근거까지 연결](/kr/dbms-v2/ai-search/graph-search/)

그래프 실습을 모두 마치면 직접 만든 [`M89_G_` 테이블만 정리](/kr/dbms-v2/ai-search/troubleshooting/#실습-정리)합니다.
