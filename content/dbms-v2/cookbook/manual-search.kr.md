---
type: dbms-v2
toc: true
title: 정비 문서에서 질문과 가까운 문단 찾기
weight: 210
description: 펌프 점검에 가까운 예시 벡터를 사용해 같은 사업장의 문단만 비교합니다. 이 실습은 임베딩 모델 없이 숫자로 거리를 확인합니다.
nextstep: cookbook/hybrid-search
---

{{< dbms_since "v9.0.0" >}} Standard

## 입력과 실행 조건

[검색 실습 SQL](/assets/dbms-9.0/89_quickstart.sql)을 한 번 실행해 `M89_DOCS`와 인덱스를 준비합니다.
`SPACE` 이름과 숫자 벡터는 이 자료에만 쓰는 예시입니다. 본문과 질문을 실제로 임베딩한 값은 아닙니다.

## 실행 SQL

[이 예제의 SQL](/assets/dbms-v2/cookbook/manual-search.sql)

```sql
SELECT R.ID, R.BODY, R.__SEARCH_VECTOR_DISTANCE AS distance
FROM VECTOR_SEARCH(
    TABLE M89_DOCS, VECTOR V, QUERY_VECTOR TO_VECTOR('[1,0,0]',3),
    SPACE 'm89-numeric-v1', METRIC COSINE, MODE EXACT,
    FILTER(TENANT=1), TOP_K 3
) R ORDER BY R.__SEARCH_VECTOR_DISTANCE, R.ID;
```

## 결과 해석

| 문단 ID | 문단 | 코사인 거리 |
|---:|---|---:|
| 1 | 펌프 밸브 점검과 누수 확인 | 0 |
| 2 | 펌프 진동과 소음 점검 | 약 0.02986 |
| 3 | 모터 베어링 교체 | 1 |

거리가 짧은 순으로 정렬합니다. ID 4는 질문과 같은 벡터여도 다른 사업장이라 제외됩니다. ID 6은 벡터가 NULL입니다.

## 내 데이터에 적용할 때

직접 준비한 문서라면 질문과 본문을 같은 임베딩 모델과 차원으로 변환하세요. 후보를 고르기 전에 권한 범위를 적용하고 원문과 버전을 다시 확인합니다.

[문서 분할과 임베딩 모델 연동](/kr/dbms-v2/ai-search/document-rag/)

벡터 검색과 혼합 검색을 모두 마치면 [검색 실습 정리](/kr/dbms-v2/ai-search/troubleshooting/#정리)에서
직접 만든 `M89_DOCS`만 삭제하세요.
