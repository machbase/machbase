---
type: dbms
title: "TEXT_SEARCH · VECTOR_SEARCH · HYBRID_SEARCH"
weight: 95
toc: true
description: "문서에서 키워드와 가까운 벡터를 찾고, 후보 필터와 최종 표시 순서를 구분합니다."
aliases:
  - /dbms/reference/sql/syntax/search-syntax/
  - /dbms-9.0/reference/sql/syntax/search-syntax/
---

{{< dbms_since "v9.0.0" >}}

Standard Edition의 TRANSACTION 테이블에서 검색 함수를 `FROM`에 둡니다.
문서를 단어로 찾을지, 질문 벡터와의 거리로 찾을지 또는 두 순위를 결합할지 선택하세요.

| 함수 | 검색 전에 준비할 것 | 앞에 표시할 결과 |
|---|---|---|
| `TEXT_SEARCH` | 텍스트 열의 BM25 인덱스가 `READY` | `__SEARCH_TEXT_SCORE`가 큰 행 |
| `VECTOR_SEARCH` | 같은 차원과 공간의 질문 벡터. `EXACT`에는 검색 인덱스가 없어도 됨 | `__SEARCH_VECTOR_DISTANCE`가 작은 행 |
| `HYBRID_SEARCH` | 활성화한 각 분기의 입력과 인덱스 | `__SEARCH_SCORE`가 큰 행 |

LOG에서 점수 없이 단어의 포함 여부만 검사할 때는
[SEARCH와 ESEARCH](/kr/dbms/sql/syntax/search-esearch-regexp-syntax/)를 사용합니다.

## 호출 문법

{{< sql_syntax name="search" >}}

아래 `[ ]`는 선택 항목 표시이며 실제 SQL에는 입력하지 않습니다.

```text
TEXT_SEARCH(TABLE table [AS alias],TEXT column,QUERY_TEXT expression,TOP_K integer
 [,FILTER(predicate)] [,RESULT_PREFIX 'prefix'])

VECTOR_SEARCH(TABLE table [AS alias],VECTOR column,QUERY_VECTOR expression,TOP_K integer
 [,SPACE 'space'] [,METRIC COSINE|L2|INNER_PRODUCT] [,MODE AUTO|EXACT]
 [,FILTER(predicate)] [,RESULT_PREFIX 'prefix'])

HYBRID_SEARCH(TABLE table [AS alias],VECTOR column,TEXT column,TOP_K integer
 [,QUERY_VECTOR expression] [,QUERY_TEXT expression] [,SPACE 'space']
 [,METRIC COSINE|L2|INNER_PRODUCT] [,MODE AUTO|EXACT] [,VECTOR_WEIGHT number]
 [,VECTOR_CANDIDATES integer] [,TEXT_CANDIDATES integer]
 [,FILTER(predicate)] [,RESULT_PREFIX 'prefix'])
```

| 항목 | 사용 규칙 |
|---|---|
| TABLE, VECTOR, TEXT | 테이블/컬럼 식별자. 값 bind `?`로 테이블명을 바꾸지 않음 |
| QUERY_VECTOR | VECTOR 식, JSON 변환 식 또는 목표 타입이 알려진 native bind |
| QUERY_TEXT | 일반 문자열 식 또는 bind |
| TOP_K | 필수 정수, 1~1000. 값 bind 가능 |
| MODE | AUTO 기본, EXACT는 벡터 인덱스 없이 동작. Hybrid에서는 벡터 분기에 적용 |
| METRIC | COSINE 기본. 검색 옵션은 `METRIC COSINE`처럼 식별자로 씀 |
| SPACE | 컬럼에 EMBEDDING_SPACE가 선언됐으면 같은 문자열 literal 필수. 미선언 컬럼에는 생략 |
| FILTER | Top-K 후보 선정 전에 적용. 일반 SQL 조건과 상관 EXISTS 사용 가능 |
| RESULT_PREFIX | 기본 `__SEARCH_`. 원본 컬럼과 반환 이름 충돌 시 바꿈. 결과 이름은 대문자로 정규화 |
| VECTOR_WEIGHT | Hybrid 0~1, 기본 0.5. 0은 텍스트만, 1은 벡터만 활성화 |
| VECTOR_CANDIDATES와 TEXT_CANDIDATES | Hybrid 분기별 후보 상한. TOP_K 이상~10000, 기본 max(100,10×TOP_K) |

## 필터와 결과 열

검색 함수에 별칭을 붙이면 원본 열과 검색 결과 열을 함께 읽을 수 있습니다. `SELECT VECTOR_SEARCH(...)` 같은 scalar 호출은 지원 문법이 아닙니다. 옵션은 중복하거나 알 수 없는 이름을 넣으면 오류입니다. 활성 텍스트 분기에는 준비된 BM25 인덱스가 필요합니다. 가중치 0이면 QUERY_VECTOR를, 가중치 1이면 QUERY_TEXT를 생략할 수 있지만 컬럼/SPACE 등 정적 검사는 유지됩니다.

반환 원본 행에 `__SEARCH_TEXT_SCORE`, `__SEARCH_VECTOR_DISTANCE`, Hybrid의 `__SEARCH_SCORE`가 추가됩니다. Hybrid의 한 분기에 없는 행은 해당 거리/텍스트 점수가 NULL일 수 있습니다. 최종 표시 순서는 ORDER BY로 지정하세요.

## 벡터 검색 예제

[첫 검색 실습](/kr/dbms/ai-search/getting-started/)의 `M89_DOCS`를 사용합니다.
특정 사업장의 문서만 검색하려면 `FILTER`를 함수 안에 넣습니다.
함수 바깥의 `WHERE`에서 다른 사업장을 거르면 이미 선택한 후보가 사라져 3건보다 적게 남을 수 있습니다.

```sql
SELECT R.ID, R.BODY, R.__SEARCH_VECTOR_DISTANCE
  FROM VECTOR_SEARCH(
    TABLE M89_DOCS, VECTOR V, QUERY_VECTOR TO_VECTOR('[1,0,0]',3),
    SPACE 'm89-numeric-v1', METRIC COSINE, MODE EXACT,
    FILTER(TENANT=1), TOP_K 3
  ) R
 ORDER BY R.__SEARCH_VECTOR_DISTANCE, R.ID;
```

1번의 거리는 0, 2번은 약 0.02986입니다. 3번과 5번은 거리가 1로 같습니다.
4번은 사업장 필터에 걸리고 6번은 벡터가 NULL이어서 후보에서 빠집니다.
`ORDER BY`는 선택된 행의 표시 순서를 정합니다.

## 두 검색의 순위 결합

`HYBRID_SEARCH`는 각 분기의 순위로 최종 점수를 계산합니다. `w`는 `VECTOR_WEIGHT`입니다.

```text
score = w/(60 + vector_rank) + (1-w)/(60 + text_rank)
```

없는 분기의 기여는 0이며, score가 클수록 앞입니다. 후보 수와 최종 TOP_K는 별개입니다. 예를 들어 분기 100개씩을 결합해 최종 5개를 반환할 수 있습니다.



## 관련 문서

- [VECTOR 값과 거리 함수](/kr/dbms/sql/types/vector/)
- [검색 실습과 인덱스 선택](/kr/dbms/ai-search/search-indexes/)
