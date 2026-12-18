---
type: dbms-v2
title: BM25·HNSW·IVF 선택 기준
weight: 20
toc: true
original: /kr/dbms/ai-search-graphrag/search-indexes/
description: 모델을 바꾸기 전에 검색 후보에서 빠진 행이 있는지, 권한 필터가 의도대로 동작하는지 확인합니다.
---

{{< dbms_since "v9.0.0" >}}

## 검색 경로 정하기

{{< v2-lab "retrieval" "질문에 맞는 검색 방식 선택" >}}

같은 질문에 대해 작은 표본의 정확 검색 결과를 먼저 보관하세요. 근사 인덱스의 반환 ID와 순서를 비교하고, 접근할 수 없는 문단이 후보에 없는지도 대조합니다.

## 검색 방식별 특성

첫 검색 실습을 마친 뒤 검색 방식과 인덱스를 선택합니다. 의미 검색은 가까운 벡터를 찾고,
BM25는 키워드 관련도를 계산하며, Hybrid 검색은 두 결과를 결합합니다.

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

호출 규칙은 다음과 같습니다.

- 검색 함수는 FROM 절의 관계로 호출합니다. `SELECT VECTOR_SEARCH(...)` 같은 scalar 호출은
  지원 문법이 아닙니다.
- 옵션을 중복해서 쓰거나 알 수 없는 이름을 넣으면 오류입니다.
- 텍스트 분기를 사용하려면 준비된 BM25 인덱스가 있어야 합니다.
- 가중치가 0이면 QUERY_VECTOR를, 1이면 QUERY_TEXT를 생략할 수 있습니다. 생략해도 컬럼과
  SPACE 같은 정적 검사는 그대로 수행합니다.

반환 행에는 원본 컬럼과 함께 `__SEARCH_TEXT_SCORE`, `__SEARCH_VECTOR_DISTANCE`가,
Hybrid에는 `__SEARCH_SCORE`가 추가됩니다. Hybrid에서 한 분기에만 들어온 행은 다른 분기의
점수가 NULL일 수 있습니다.

검색 함수는 순서를 보장하지 않으므로 최종 표시 순서는 ORDER BY로 지정하세요.

Hybrid는 거리와 BM25 점수를 단순 합산하지 않습니다. 각 분기의 rank를 다음 식으로 합칩니다.

```text
score = w/(60 + vector_rank) + (1-w)/(60 + text_rank)
```

`w`는 VECTOR_WEIGHT이고, 행이 없는 분기의 기여는 0입니다. score가 클수록 앞입니다.

분기별 후보 수와 최종 TOP_K는 별개입니다. 예를 들어 분기마다 100개를 모아 결합한 뒤 최종
5개만 반환할 수 있습니다.

### VECTOR 값과 거리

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

세 거리 함수 모두 **작은 값이 앞**입니다. 세 번째 인자는 `'L2'`처럼 문자열로 씁니다.

입력값 처리 규칙은 다음과 같습니다.

- 두 입력의 차원은 같아야 합니다. NaN과 Infinity, 숫자가 아닌 JSON, 범위를 넘는 값은
  거부합니다.
- 선언 차원보다 짧은 JSON이나 고정 VECTOR 컬럼 입력은 뒤를 0으로 채웁니다. 반대로 차원을
  넘기면 오류입니다.
- JSON 안의 NULL 요소는 0으로 보정합니다. 컬럼 값 전체가 SQL NULL인 경우와 영벡터는 서로
  다른 값으로 구분합니다.
- 요소 NULL을 어떻게 다루는지는 SDK마다 다릅니다.

`TO_VECTOR`는 자동으로 정규화하지 않습니다. 문서와 질문에 같은 모델, 같은 revision, 같은
전처리와 정규화 정책을 적용하는 것은 애플리케이션의 책임입니다.

SPACE는 그 약속에 이름을 붙여 두는 장치입니다. 모델을 실행하거나 벡터가 실제로 그 모델에서
나왔는지 검증하지는 않습니다. 차원이 같아도 서로 다른 모델의 벡터를 한 컬럼에 섞으면 의미
검색이 깨집니다.

### 벡터의 원소 수 확인하기 {#vector-array}

{{< dbms_since "v9.0.0" >}}

9.0 Standard에서 4,096차원 벡터를 같은 길이의 숫자 배열로 변환할 수 있습니다.
질문 벡터가 모델에서 기대한 차원과 일치하는지 먼저 확인합니다.
아래는 짧은 입력을 0으로 채운 뒤 **변환된 배열 길이**를 검사하는 실습입니다.

```sql
SELECT ARRAY_LENGTH(CAST(TO_VECTOR('[1,2,3]',4096) AS DOUBLE[4096])) AS N;
SELECT ARRAY_LENGTH(CAST(TO_VECTOR('[1,2,3]',4096) AS FLOAT[4096])) AS N;
```

두 결과는 모두 4096입니다. 처음 세 숫자만 의미가 있는 예시이므로 실제 임베딩으로 사용하지 마세요.
문자로 읽으려면 `VECTOR_TO_JSON(V)`을, 앱으로 가져가려면 [SDK의 VECTOR 처리](/kr/dbms-v2/ai-search/application-integration/)를 확인하세요.
[숫자 배열의 실제 길이](/kr/dbms-v2/sql/types/array/)도 함께 비교하세요.

입력이 전체 SQL NULL이면 각 함수의 계약대로 NULL을 전파합니다. 타입이 맞지 않는 입력까지
허용한다는 뜻은 아닙니다.

## 권한과 업무 필터

조건을 어디에 두는지가 결과를 바꿉니다.

- `FILTER(TENANT=1)`은 **Top-K를 뽑기 전에** 걸러서 tenant 1 안에서 Top-K를 구합니다.
- 검색 바깥의 `WHERE R.TENANT=1`은 **이미 뽑힌 Top-K를** 나중에 줄입니다. 그래서 결과 집합과
  건수가 달라질 수 있습니다.

업무 권한은 뒤에서 줄이면 안 되므로 애플리케이션이 검색 함수 안에 넣어야 합니다.

[첫 검색](/kr/dbms-v2/ai-search/getting-started/)의 ACL 예제에서 `D`는 검색 대상 행의 별칭이고 `R`은 반환 관계의 별칭입니다.
`FILTER` 안에서는 아직 반환 관계가 없으므로 `D`를 사용합니다.

사용자와 tenant 값은 인증된 세션의 업무 권한에서 얻어 bind하세요. 화면에서 받은 tenant
번호를 그대로 믿는 API로 만들지 않습니다.

Python prepared cursor가 이미 있다면 다음처럼 문서 권한을 함께 bind할 수 있습니다. 먼저 `M89_ACL(USER_ID INTEGER,DOC_ID INTEGER)`와 해당 권한 행을 준비해야 합니다.

```python
query = """SELECT R.ID,R.BODY FROM VECTOR_SEARCH(TABLE M89_DOCS AS D,VECTOR D.V,
 QUERY_VECTOR TO_VECTOR(?,3),SPACE 'm89-numeric-v1',MODE EXACT,
 FILTER(D.TENANT=? AND EXISTS(SELECT 1 FROM M89_ACL A
 WHERE A.USER_ID=? AND A.DOC_ID=D.DOC_ID)),TOP_K ?) R
 ORDER BY R.__SEARCH_VECTOR_DISTANCE,R.ID"""
cur.execute(query, ['[1,0,0]', 1, 7, 3])
print(cur.fetchall())
```

tenant나 범위처럼 단순한 조건에는 B-tree 인덱스를 함께 두면 선행 필터 최적화에 도움이
됩니다.

OR, 함수식, 상관 EXISTS를 쓴 조건도 SQL로는 모두 지원합니다. 다만 단순 B-tree 선행 경로
대신 일반 FILTER 평가가 선택될 수 있습니다.

한 문서에 ACL 행이 여러 개일 때 JOIN을 쓰면 원본 청크가 그만큼 복제됩니다. 이런 경우에는
EXISTS가 적합합니다.

공개된 검색 함수는 TEXT_SEARCH, VECTOR_SEARCH, HYBRID_SEARCH 세 개뿐입니다.

내부 후보 실행기 이름을 SQL 함수 `SEARCH_CANDIDATES`로 호출할 수 없고,
`CANDIDATES(SELECT...)`, GRAPH_TRAVERSE, `MODE ANN`, VECTOR_TO_STR도 지원 문법이
아닙니다.

## 문법 레퍼런스

- [VECTOR 타입](/kr/dbms-v2/sql/types/vector/)
- [검색 문법과 함수](/kr/dbms-v2/sql/syntax/search-syntax/)
