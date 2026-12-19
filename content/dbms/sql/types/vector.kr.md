---
type: dbms
title: "VECTOR · 고정 차원 벡터"
weight: 95
toc: true
description: "임베딩 차원과 공간을 지정하고 영벡터, NULL, 부족한 원소, 거리의 정렬 방향을 구분합니다."
aliases:
  - /dbms/reference/sql/types/vector/
  - /dbms-9.0/reference/sql/types/vector/
---

{{< dbms_since "v9.0.0" >}}

`VECTOR(n)`은 Standard Edition의 TRANSACTION 테이블에 길이가 같은 숫자 벡터를 저장합니다.
차원 `n`은 1~65,536이며 각 원소는 유한한 FLOAT32 값입니다.

검색에 사용할 임베딩은 같은 모델과 전처리로 만들어야 합니다.
여러 채널의 측정값처럼 행마다 원소 수가 다르거나 개별 원소의 NULL을 보존해야 한다면
[숫자 ARRAY](/kr/dbms/sql/types/array/)를 사용하세요.

## 선언과 입력

```sql
CREATE TRANSACTION TABLE VECTOR_DOCS (
 ID LONG PRIMARY KEY,
 EMBEDDING VECTOR(3) PROPERTY(EMBEDDING_SPACE='documents-v1')
);
INSERT INTO VECTOR_DOCS VALUES(1,TO_VECTOR('[1,0,0]',3));
SELECT VECTOR_TO_JSON(EMBEDDING) FROM VECTOR_DOCS WHERE ID=1;
```

결과의 세 원소는 1, 0, 0입니다. `TO_VECTOR`는 이미 있는 숫자를 벡터로 변환합니다.
원문에서 임베딩을 계산하는 작업은 앱이 수행합니다.

`EMBEDDING_SPACE`는 문서와 질문에 같은 임베딩 공간을 사용하기 위한 이름입니다.
이 열로 [VECTOR_SEARCH](/kr/dbms/sql/syntax/search-syntax/)를 호출할 때는
`SPACE 'documents-v1'`을 지정합니다. 같은 차원이어도 모델, 버전, 전처리,
정규화 기준이 다른 벡터는 섞지 마세요. 공간 이름만으로 실제 모델을 검증할 수는 없습니다.

## 값 변환과 거리 함수


| 표현식 | 결과와 규칙 |
|---|---|
| `TO_VECTOR(value,n)` | 숫자 JSON VARCHAR/TEXT/CLOB 또는 FLOAT ARRAY → VECTOR(n) |
| `VECTOR_DIM(v)` | 차원 INTEGER |
| `VECTOR_NORM(v)` | L2 norm DOUBLE |
| `VECTOR_NORMALIZE(v)` | 같은 차원의 단위 벡터. 영벡터는 오류 |
| `VECTOR_DISTANCE(a,b,'COSINE')` | 1−cosine similarity. 영벡터 거부 |
| `VECTOR_DISTANCE(a,b,'L2')` | 제곱하지 않은 Euclidean 거리 |
| `VECTOR_DISTANCE(a,b,'INNER_PRODUCT')` | 내적의 음수 |
| `VECTOR_TO_JSON(v)` | 숫자 JSON TEXT |
| `CAST(v AS FLOAT[n])` / `DOUBLE[n]` | 같은 차원의 SQL ARRAY. ARRAY 선언 상한 n≤65536 |

거리가 작을수록 가까운 후보입니다. 거리 함수의 세 번째 인자는 `'L2'`처럼 문자열로 씁니다.
검색 함수의 옵션은 `METRIC L2`처럼 적습니다. 비교할 두 벡터는 차원이 같아야 합니다.
`TO_VECTOR`는 자동으로 정규화하지 않습니다.

```sql
SELECT VECTOR_TO_JSON(TO_VECTOR('[1,null]',4)) AS padded;
SELECT VECTOR_DISTANCE(TO_VECTOR('[3,0]',2),
                       TO_VECTOR('[0,4]',2), 'L2') AS d;
```

첫 결과는 `[1,0,0,0]`입니다. 두 번째 결과는 두 점 사이의 직선거리인 5입니다.

| 입력 | 처리 |
|---|---|
| 숫자 JSON에 `null`이 포함됨 | 해당 원소를 0으로 변환. SDK별 입력 방식은 별도 확인 |
| JSON이나 고정 차원 열에 짧은 벡터를 입력 | 뒤쪽을 0으로 채움 |
| 모든 원소가 0 | 값이 있는 영벡터. 코사인 거리와 정규화에는 쓸 수 없음 |
| 벡터 열 자체가 SQL NULL | 벡터가 없는 행. 영벡터와 구분 |
| 차원 초과, NaN, Infinity, 잘못된 숫자 JSON | 입력 오류 |

## 같은 차원의 배열로 변환

9.0에서는 `VECTOR(4096)`도 같은 길이의 `DOUBLE[4096]` 또는 `FLOAT[4096]` 배열로
변환할 수 있습니다. 큰 벡터를 화면에 모두 출력하지 않고 원소 수만 확인할 수 있습니다.

```sql
SELECT ARRAY_LENGTH(CAST(TO_VECTOR('[1,2,3]',4096) AS DOUBLE[4096])) AS n;
SELECT ARRAY_LENGTH(CAST(TO_VECTOR('[1,2,3]',4096) AS FLOAT[4096])) AS n;
```

두 결과 모두 4096입니다. 숫자 세 개만 넣었지만 벡터 생성 시 나머지를 0으로 채웠습니다.
열 전체가 SQL NULL이면 함수별 NULL 전파 규칙을 따르며, 잘못된 타입은 오류로 처리합니다.

[검색 실습과 인덱스 선택](/kr/dbms/ai-search/search-indexes/)

## 큰 벡터의 JSON 출력

`VECTOR_TO_JSON`은 입력 차원에 맞춰 출력 버퍼를 확보합니다. JSON 표현이 32 KiB를
넘는 큰 벡터도 전체 값을 TEXT로 반환합니다. 차원과 숫자 표현에 따라 출력 길이가 달라지므로
애플리케이션에서 작은 고정 길이 문자열로 받지 않습니다.

SQL ARRAY의 요소 수 제한과 VECTOR의 차원 제한은 별개입니다. 큰 벡터는 native VECTOR
API 또는 `VECTOR_TO_JSON`으로 읽습니다. CLI 화면이나 애플리케이션이 출력을 줄여 표시할
경우 서버 반환값의 길이와 클라이언트의 표시 및 버퍼 제한을 구분해 확인합니다.
