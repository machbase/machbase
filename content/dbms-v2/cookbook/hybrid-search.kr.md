---
type: dbms-v2
toc: true
title: 펌프라는 단어와 증상의 의미를 함께 검색
weight: 220
description: 모델이 만든 벡터가 아직 없는 문단도 펌프 점검과 관련된 정확한 단어를 담고 있다면 검색 후보로 남깁니다.
nextstep: cookbook/graph
---

{{< dbms_since "v9.0.0" >}} Standard

## 입력과 실행 조건

[검색 실습 SQL](/assets/dbms-9.0/89_quickstart.sql)을 한 번 실행해 `M89_DOCS`와 인덱스를 준비합니다.
`SPACE` 이름과 숫자 벡터는 이 자료에만 쓰는 예시입니다. 본문과 질문을 실제로 임베딩한 값은 아닙니다.

## 실행 SQL

[이 예제의 SQL](/assets/dbms-v2/cookbook/hybrid-search.sql)

```sql
SELECT R.ID, R.BODY
FROM HYBRID_SEARCH(
    TABLE M89_DOCS, VECTOR V, TEXT BODY,
    QUERY_VECTOR TO_VECTOR('[1,0,0]',3), QUERY_TEXT '펌프',
    SPACE 'm89-numeric-v1', MODE AUTO, VECTOR_WEIGHT 0.5,
    VECTOR_CANDIDATES 10, TEXT_CANDIDATES 10,
    FILTER(TENANT=1), TOP_K 3
) R ORDER BY R.__SEARCH_SCORE DESC, R.ID;
```

## 결과 해석

| 후보 ID | 내용 | 확인할 점 |
|---:|---|---|
| 2 | 펌프 진동과 소음 점검 | 키워드와 벡터 양쪽에 해당 |
| 1 | 펌프 밸브 점검과 누수 확인 | 두 검색의 순위를 함께 고려 |
| 6 | 펌프 점검 임베딩 대기 | 벡터가 NULL이어도 텍스트로 발견 |

위 표는 실습 데이터의 한 결과입니다. 검색 모드, 인덱스와 동률에 따라 순서가 달라질 수 있습니다.
[벡터만 사용한 검색](/kr/dbms-v2/cookbook/manual-search/)에서 빠진 ID 6이 어떻게 들어왔는지 확인하세요.

{{< v2-lab "retrieval" "질문에 맞는 검색 선택" "" >}}

## 내 데이터에 적용할 때

텍스트 점수와 벡터 거리는 값의 방향과 범위가 다릅니다. 원점수의 단순 합 대신 결합 순위와 실제 문서를 함께 평가합니다.

[검색 방식과 인덱스 선택](/kr/dbms-v2/ai-search/search-indexes/)

벡터 검색과 혼합 검색을 모두 마치면 [검색 실습 정리](/kr/dbms-v2/ai-search/troubleshooting/#정리)에서
직접 만든 `M89_DOCS`만 삭제하세요.
