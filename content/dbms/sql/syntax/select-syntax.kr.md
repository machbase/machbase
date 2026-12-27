---
type: dbms
title: SELECT · 조회 절 조합
weight: 10
toc: true
description: 입력, 행 필터, 시간 범위, 집계, 정렬, 페이징 절을 조합하고 같은 쿼리에서 윈도와 하위 조회를 쓰는 위치를 확인합니다.
aliases:
  - /dbms/reference/sql/syntax/select-syntax/
  - /dbms-9.0/reference/sql/syntax/select-syntax/
---

{{< dbms_since >}}

먼저 어떤 입력에서 어떤 행을 읽을지 정하고, 그 결과를 그대로 표시할지 집계할지 선택하세요.
같은 측정값을 비교하더라도 조건을 넣는 위치에 따라 평균, 이전 값, 표시할 행 수가 달라집니다.

| 찾을 결과 | 먼저 쓸 절 | 다음 단계 |
|---|---|---|
| 지정한 범위의 측정값 | [WHERE](#where-절) | LOG 도착 시각을 쓰면 [DURATION](#duration) |
| 장치별 평균이 50을 넘는 목록 | [GROUP BY와 HAVING](#group-by--having) | 평균으로 걸러낸 뒤 정렬 |
| 센서마다 최신 측정 한 건 | [LATEST ON](/kr/dbms/sql/syntax/latest-on-syntax/) | 같은 시각의 동률 처리 |
| 직전 값과의 변화량 | [LAG와 OVER](/kr/dbms/sql/syntax/window-function-over-syntax/) | 계산한 값으로 걸러내려면 바깥 SELECT |
| 장치명과 측정값을 한 행에 표시 | [JOIN](#join) | 데이터가 없는 장치도 남길지 결정 |
| 같은 순서로 다음 페이지 조회 | [ORDER BY](#order-by) | [OFFSET과 FETCH](#page90) |

데이터 없이 바로 확인할 수 있는 [상수 SELECT](#from-절-없는-select)와
[다섯 행으로 실습하는 정렬](#order90)부터 시작할 수 있습니다.

## SELECT 전체 문법

{{< sql_syntax name="select" >}}

```text
query_stmt ::=
    [ with_clause ]
    select_stmt

select_stmt ::=
    'SELECT' [ hint_clause ] [ 'DISTINCT' | 'ALL' ] target_list
    [ 'FROM' table_reference_list ]
    [ 'WHERE' condition_expr ]
    [ 'DURATION' duration_expr ]
    [ 'LATEST ON' timestamp_column 'PARTITION BY' key_list [ tie_clause ] ]
    [ sample_clause ]
    [ 'GROUP BY' expr_list ]
    [ 'HAVING' condition_expr ]
    [ subsample_clause ]
    [ 'WITH PROVENANCE' [ 'AS' alias ] ]
    [ 'ORDER BY' sort_key [ ',' sort_key ]* ]
    [ 'SERIES BY' condition_expr ]
    [ page_clause ]

sort_key ::= expr [ 'ASC' | 'DESC' ] [ 'NULLS FIRST' | 'NULLS LAST' ]
page_clause ::= 'LIMIT' [ offset ',' ] row_count
              | 'LIMIT' ( row_count | 'ALL' ) [ 'OFFSET' offset ]
              | 'OFFSET' offset [ 'ROW' | 'ROWS' ] [ fetch_clause ]
              | fetch_clause [ 'OFFSET' offset [ 'ROW' | 'ROWS' ] ]
fetch_clause ::= 'FETCH' ( 'FIRST' | 'NEXT' ) [ row_count ] ( 'ROW' | 'ROWS' ) 'ONLY'

-- 집합 연산자
select_stmt 'UNION ALL' select_stmt
```

위 순서는 SQL을 작성하는 순서입니다. 테이블과 집계 유형마다 함께 쓸 수 있는 절이 다릅니다.
기본 설정에서는 `DURATION`을 `WHERE` 뒤, 그룹화나 정렬 앞에 씁니다.
호환 모드를 사용하는 기존 스크립트는 [DURATION 위치](#duration)를 확인하세요.

`with_clause`는 Standard Edition에서 일반 CTE와 재귀 CTE를 선언합니다. 전체 문법과 제한은
[WITH / CTE syntax](/kr/dbms/sql/syntax/cte-syntax/)를 참고하십시오.

Machbase 9.0 Standard Edition에서 초기항과 재귀항이 읽는 테이블은 TRANSACTION으로 제한됩니다.
탐색 결과는 후속 일반 CTE나 최종 SELECT에서 TAG, LOG, LOOKUP, VOLATILE 테이블과 결합할 수 있습니다.

### 시계열 조회 절

Standard Edition에서 SAMPLE BY는 LATEST 뒤, GROUP BY 앞에 작성합니다.
SUBSAMPLE은 HAVING 뒤, WITH PROVENANCE는 최종 ORDER BY 앞에 작성합니다.
시간 JOIN과 입력의 TIMESTAMP 및 WITH SOURCE는 FROM 안에서 선언합니다.
각 절의 전체 BNF와 인자 제약은 아래 레퍼런스에서 확인합니다.

| 구문 | 문법 레퍼런스 |
|---|---|
| 시간축, 시간 JOIN, TIE | [TIMESTAMP와 시계열 JOIN](/kr/dbms/sql/syntax/time-series-join-syntax/) |
| 그룹별 최신 행 | [LATEST ON](/kr/dbms/sql/syntax/latest-on-syntax/) |
| 버킷, 채움, 시간대, 기대 키 | [SAMPLE BY / FILL](/kr/dbms/sql/syntax/sample-fill-syntax/) |
| 원본 행 선택 | [SUBSAMPLE](/kr/dbms/sql/syntax/subsample-syntax/) |
| 집계 윈도 프레임 | [OVER / ROWS](/kr/dbms/sql/syntax/window-function-over-syntax/#rows-bnf) |
| 원본 선언과 근거 JSON | [WITH SOURCE / WITH PROVENANCE](/kr/dbms/sql/syntax/source-provenance-syntax/) |

### 대상 목록 (target_list)

`SELECT *`는 전체 열을, `SELECT name, value`는 지정한 열을 그 순서대로 가져옵니다.
한 테이블의 열만 모두 가져오려면 조인 별칭에 `.*`를 붙이세요.
두 행의 이름은 같아도 값이 다르면 `SELECT DISTINCT name, value`에서는 별도 행입니다.

Machbase 9.0 Standard Edition에서는 일반 SELECT 목록에서 `value - LAG(value, 1) OVER (ORDER BY time)`처럼 윈도
결과를 계산에 바로 사용할 수 있습니다. 같은 쿼리의 WHERE는 윈도 계산에 들어갈 행을 먼저 제한합니다. 계산된 값으로 필터링하거나 집계하려면 결과에 별칭을 주고 바깥
SELECT에서 참조합니다.

[SELECT 결과 식에서 윈도 함수 사용하기](/kr/dbms/sql/syntax/window-function-over-syntax/#window-expressions) ·
[윈도 함수 사용 위치](/kr/dbms/sql/syntax/window-function-over-syntax/#window-expression-scope)

```text
target_list ::=
    '*'
  | target_expr ( ',' target_expr )*

target_expr ::=
    table_alias '.' '*'
  | column_name [ [ 'AS' ] alias ]
  | expr [ [ 'AS' ] alias ]
  | '(' subquery ')' [ [ 'AS' ] alias ]
```

### FROM 절

```text
table_reference_list ::=
    table_reference ( ',' table_reference )*

table_reference ::=
    table_name [ alias ]
  | '(' subquery ')' [ alias ]
  | table_name [ alias ] join_clause
  | view_name [ alias ]

join_clause ::=
    [ 'INNER' | 'LEFT' [ 'OUTER' ] | 'RIGHT' [ 'OUTER' ] ] 'JOIN' table_reference 'ON' condition_expr
  | 'CROSS JOIN' table_reference
  | time_series_join_clause
```

일반 테이블과 뷰 외에 [파일을 읽는 READ](/kr/dbms/sql/syntax/read-syntax/)와
[검색 함수](/kr/dbms/sql/syntax/search-syntax/)도 `FROM`에 둘 수 있습니다.
시간 연산 입력에는 별칭 뒤에 `TIMESTAMP`와 `WITH SOURCE`를 선언할 수 있습니다.
time_series_join_clause의 전체 문법은 [시계열 JOIN](/kr/dbms/sql/syntax/time-series-join-syntax/)을 따릅니다.

---

## FROM 절 없는 SELECT

테이블 조회 없이 상수, 산술식, 단순 함수 결과를 1행으로 반환합니다.

```sql
SELECT 1;
SELECT 'alive';
SELECT 1 + 2;
SELECT ABS(-7);
SELECT SYSDATE;
```

---

### 조건에 따라 행 수 확인하기

조건식, 날짜·기간, 정렬과 페이징은 Standard와 Cluster에서 지원합니다. 아래 EXISTS 예제는 Standard 기준입니다.

{{< dbms_since "v9.0.0" >}}

FROM을 생략하면 한 행에서 시작합니다. FALSE와 NULL은 그 행을 제외합니다. LIMIT 0과 OFFSET 1도 결과를 비웁니다.

```sql
SELECT 1 AS n;
SELECT 1 AS n WHERE TRUE;
SELECT 1 AS n WHERE FALSE;
SELECT 1 AS n WHERE NULL;
SELECT 1 AS n LIMIT 0;
SELECT 1 AS n OFFSET 1;
SELECT 1 AS n WHERE TRUE OFFSET 0 ROWS FETCH NEXT ROW ONLY;
```

입력 행이 없어도 그룹 없는 집계는 한 행을 만듭니다. 첫 조회의 COUNT는 0, SUM은 NULL입니다. 결과 자체를 제외하려면 HAVING 또는 LIMIT을 적용합니다.

```sql
SELECT COUNT(*) AS n, SUM(1) AS s WHERE FALSE;
SELECT COUNT(*) AS n WHERE FALSE LIMIT 0;
SELECT COUNT(*) AS n HAVING COUNT(*) = 1;
SELECT 1 AS n HAVING FALSE;
```

스칼라 하위 질의가 0행이면 값은 NULL입니다. 두 번째 조회는 false와 true, 마지막 두 조회는 각각 2를 반환합니다.

```sql
SELECT (SELECT 2 WHERE TRUE) AS v,
       (SELECT 3 WHERE FALSE) AS n;
SELECT EXISTS(SELECT 1 WHERE FALSE) AS a,
       NOT EXISTS(SELECT 1 OFFSET 1) AS b;
SELECT 1 AS i WHERE FALSE UNION ALL SELECT 2 AS i;
SELECT 1 AS i UNION ALL SELECT 2 AS i OFFSET 1 ROWS;
```

## WHERE 절

윈도 함수는 같은 SELECT의 `WHERE`를 통과한 행을 대상으로 계산합니다. 이전 행까지 포함한 누적합이나 전체 개수를 유지하려면 인라인 뷰에서 집계한 뒤 바깥
SELECT에서 표시할 행을 고르세요. [집계 범위와 표시 범위](/kr/dbms/query/rows/#filter-scope)

```text
condition_expr ::=
    expr comparison_op expr
  | expr [ 'NOT' ] 'BETWEEN' expr 'AND' expr
  | column_name [ 'NOT' ] 'IN' '(' ( value_list | subquery ) ')'
  | [ 'NOT' ] 'EXISTS' '(' subquery ')'
  | expr [ 'NOT' ] 'LIKE' pattern_literal
  | column_name 'RANGE' duration_spec
  | column_name [ 'NOT' ] 'SEARCH' string_literal
  | column_name 'ESEARCH' pattern_literal
  | column_name [ 'NOT' ] 'REGEXP' pattern_literal
  | expr 'IS' [ 'NOT' ] 'NULL'
  | condition_expr ( 'AND' | 'OR' ) condition_expr
  | 'NOT' condition_expr
  | '(' condition_expr ')'
  | '(' subquery ')'
```

### 주요 WHERE 연산자

| 연산자 | 설명 |
|--------|------|
| `=`, `<>`, `<`, `<=`, `>`, `>=` | 비교 연산자 |
| `BETWEEN value1 AND value2` | 양쪽 경계값을 포함하는 범위 조건 |
| `EXISTS (subquery)` | 하위 조회가 한 행 이상을 반환하면 참 |
| `LIKE '%part%'` | 원문에 부분 문자열이 포함되었는지 검사 |
| `IN (value_list)` | 값 목록 조건 |
| `IN (subquery)` | 서브쿼리 IN |
| `RANGE n unit` | 현재 시각 기준 시간 범위 조건 |
| `SEARCH 'keyword'` | 키워드 인덱스 기반 텍스트 검색 |
| `ESEARCH 'pattern%'` | 확장 텍스트 검색 (% 와일드카드) |
| `REGEXP 'pattern'` | 정규 표현식 검색 (인덱스 미사용) |
| `IS NULL` / `IS NOT NULL` | NULL 조건 |

`sensor_log`의 `value`는 숫자, `status`는 문자열입니다.
아래 `log_table.message`에 `SEARCH`나 `ESEARCH`를 사용하려면
[KEYWORD 인덱스](/kr/dbms/sql/syntax/search-esearch-regexp-syntax/)가 필요합니다.

```sql
-- BETWEEN
SELECT * FROM sensor_log WHERE value BETWEEN 10.0 AND 20.0;

-- IN
SELECT * FROM sensor_log WHERE status IN ('OK', 'WARN');

-- RANGE (현재 시각 기준 최근 1시간)
SELECT * FROM sensor_log WHERE _arrival_time RANGE 1 HOUR;

-- SEARCH (키워드 인덱스 사용)
SELECT * FROM log_table WHERE message SEARCH 'error';

-- ESEARCH (와일드카드 패턴)
SELECT * FROM log_table WHERE message ESEARCH 'timeout%';

-- REGEXP (정규식)
SELECT * FROM log_table WHERE message REGEXP 'error[0-9]+';
```

### IN과 NOT IN의 NULL 및 빈 집합 {#in-null}

`WHERE`는 TRUE인 행만 남깁니다. 목록에서 같은 값을 찾지 못해도 NULL이 있으면 비교 결과를 확정할 수 없습니다.

| 왼쪽 값 | 오른쪽 입력 | IN | NOT IN |
|---|---|---|---|
| 1 | (1, NULL) | TRUE | FALSE |
| 2 | (1, NULL) | UNKNOWN | UNKNOWN |
| NULL | 0행인 하위 쿼리 | FALSE | TRUE |

제외 목록에서 미등록 ID를 무시하려면 `ID NOT IN (SELECT ID FROM EXCLUDED WHERE ID IS NOT NULL)`처럼 오른쪽의 NULL을 먼저 거릅니다. 왼쪽 NULL의 포함 여부는 `IS NULL`로 별도 지정하세요. Cluster의 분산 하위 쿼리에는 [별도 제한](/kr/dbms/sql/types/boolean/)이 있습니다.

---

## GROUP BY / HAVING

`WHERE`는 집계에 들어갈 원본 행을, `HAVING`은 집계가 끝난 그룹을 거릅니다.
예를 들어 40과 80을 보낸 센서의 평균은 60입니다. 아래 쿼리에서는 두 값 모두 집계에
들어갑니다. `WHERE value > 50`으로 바꾸면 80만 남습니다.

```text
'GROUP BY' expr_list [ 'HAVING' condition_expr ]
```

```sql
SELECT name, AVG(value), MAX(value), COUNT(*)
  FROM sensor_log
 GROUP BY name
HAVING AVG(value) > 50.0;
```

---

## ORDER BY

```text
'ORDER BY' sort_key [ ',' sort_key ]*
```

```sql
SELECT name, value FROM sensor_log ORDER BY value DESC;
SELECT name, value FROM sensor_log ORDER BY name ASC, value DESC;
```

Machbase 9.0 Standard Edition에서 `LAG(id, 1) OVER (PARTITION BY topic ORDER BY id)`는 TEXT 토픽별로 ID 순서에
따라 이전 값을 구합니다. SELECT 끝의 `ORDER BY topic, id`는 조회한 결과를 정렬합니다. 윈도 안에서 `ORDER BY topic`처럼 TEXT를 정렬 키로
지정하면 `ERR-02353`이 발생합니다. [TEXT로 파티션 나누기](/kr/dbms/sql/syntax/window-function-over-syntax/#text-partition)

---

### NULL 위치와 여러 정렬 키 {#order90}

{{< dbms_since "v9.0.0" >}}

다음 LOOKUP 테이블은 페이징과 윈도 함수 실습에서도 사용합니다. 같은 이름이 없는지 확인하고 문장별로 실행하세요.

```sql
CREATE LOOKUP TABLE MB90_Q45S (
    id INTEGER PRIMARY KEY, v INTEGER, s VARCHAR(24)
);
INSERT INTO MB90_Q45S VALUES (1, NULL, NULL);
INSERT INTO MB90_Q45S VALUES (2, 30, 'c');
INSERT INTO MB90_Q45S VALUES (3, 10, 'a');
INSERT INTO MB90_Q45S VALUES (4, NULL, NULL);
INSERT INTO MB90_Q45S VALUES (5, 20, 'b');
```

```sql
SELECT id, v FROM MB90_Q45S ORDER BY v ASC NULLS FIRST, id;
SELECT id, v FROM MB90_Q45S ORDER BY v ASC NULLS LAST, id;
SELECT id, v FROM MB90_Q45S ORDER BY v DESC NULLS FIRST, id;
SELECT id, v FROM MB90_Q45S ORDER BY v DESC NULLS LAST, id;
```

| ORDER BY v | id |
|---|---|
| ASC NULLS FIRST | 1, 4, 3, 5, 2 |
| ASC NULLS LAST | 3, 5, 2, 1, 4 |
| DESC NULLS FIRST | 1, 4, 2, 5, 3 |
| DESC NULLS LAST | 2, 5, 3, 1, 4 |

생략하면 오름차순에서 NULL이 먼저, 내림차순에서 마지막입니다. 각 키에 따로 지정합니다. 끝에 고유한 id를 두면 같은 값끼리도 순서가 일정합니다.

```sql
SELECT id, v, s FROM MB90_Q45S
ORDER BY v DESC NULLS LAST, s ASC NULLS FIRST, id;
SELECT id FROM MB90_Q45S ORDER BY v, id;
SELECT id FROM MB90_Q45S ORDER BY v DESC, id;
```

## LIMIT

{{< sql_syntax name="limit" >}}

{{< sql_syntax name="offset" >}}

```text
'LIMIT' [ offset ',' ] row_count
'LIMIT' row_count [ 'OFFSET' offset ]
```

`LIMIT 20, 10`은 20행을 건너뛰고 최대 10행을 읽습니다. `LIMIT 10 OFFSET 20`과 같습니다.
다음 두 예제에는 정렬 기준이 없습니다. 재실행해도 같은 행을 보려면 `ORDER BY`에
동률을 구별할 수 있는 키까지 넣어야 합니다.

```sql
-- 처음 10건만 조회
SELECT * FROM sensor_log LIMIT 10;

-- 11번째부터 10건 조회
SELECT * FROM sensor_log LIMIT 10, 10;
```

---

### OFFSET, FETCH {#page90}

{{< dbms_since "v9.0.0" >}}

[위 정렬 예제](#order90)의 다섯 행에서 첫 행을 건너뛰고 두 행을 읽습니다. 처음 두 결과는 2, 3이고 괄호를 쓴 마지막 결과는 3, 4입니다.

```sql
SELECT id FROM MB90_Q45S ORDER BY id OFFSET 1 ROWS FETCH NEXT 2 ROWS ONLY;
SELECT id FROM MB90_Q45S ORDER BY id FETCH FIRST 2 ROWS ONLY OFFSET 1;
SELECT id FROM MB90_Q45S ORDER BY id OFFSET (2) ROWS FETCH NEXT (2) ROWS ONLY;
```

| OFFSET / FETCH | LIMIT | id |
|---|---|---|
| `FETCH FIRST ROW ONLY` | `LIMIT 1` | 1 |
| `OFFSET 1 ROW FETCH NEXT 2 ROWS ONLY` | `LIMIT 2 OFFSET 1`, `LIMIT 1,2` | 2, 3 |
| `OFFSET 3` | `LIMIT ALL OFFSET 3` | 4, 5 |
| `FETCH FIRST 0 ROWS ONLY` | `LIMIT 0` | ∅ |

수량은 0–9223372036854775807의 정수, NULL 또는 위치·이름 바인드입니다. 괄호는 한 겹까지 허용합니다. SQL에 직접 쓸 때는 음수, 소수, 컬럼, 계산식을 사용할 수 없습니다.
OFFSET NULL은 0, FETCH NULL은 제한 없음입니다. LIMIT 바인드에는 기존 규칙이 적용되므로 무제한은 LIMIT ALL로 지정합니다.

```sql
SELECT 1 OFFSET NULL FETCH NEXT NULL ROWS ONLY;
SELECT 1 FETCH FIRST 0 ROWS ONLY;
```

위 결과는 1행과 0행입니다. LIMIT과 FETCH의 병용, OFFSET 중복, WITH TIES, PERCENT는 지원하지 않습니다. 아래 페이지의 id는 (3, 5), (2,
1), (4)입니다.

```sql
SELECT id, v FROM MB90_Q45S ORDER BY v ASC NULLS LAST, id
OFFSET 0 ROWS FETCH NEXT 2 ROWS ONLY;
SELECT id, v FROM MB90_Q45S ORDER BY v ASC NULLS LAST, id
OFFSET 2 ROWS FETCH NEXT 2 ROWS ONLY;
SELECT id, v FROM MB90_Q45S ORDER BY v ASC NULLS LAST, id
OFFSET 4 ROWS FETCH NEXT 2 ROWS ONLY;
```

CTE는 2, 3, 4를 남깁니다. 바깥 SELECT에서 내림차순으로 정렬하고 한 행을 건너뛰면 3입니다.

```sql
WITH c AS (
    SELECT id FROM MB90_Q45S ORDER BY id OFFSET 1 ROWS FETCH FIRST 3 ROWS ONLY
)
SELECT id FROM c ORDER BY id DESC OFFSET 1 FETCH NEXT ROW ONLY;
```

[윈도 함수](/kr/dbms/sql/syntax/window-function-over-syntax/#peers90)와 [SDK 예제](/kr/dbms/connect/concepts-common/#paging90)를 마친 후 삭제하세요.

```sql
DROP TABLE MB90_Q45S;
```

### 부동소수점 바인드와 행 수 {#page-binds}

{{< dbms_since "v9.0.0" >}}

SQL에는 행 수를 정수로 씁니다. `LIMIT`, `OFFSET`, `FETCH`에 FLOAT 또는 DOUBLE을 **바인드**하면 가장 가까운 정수로 반올림한 다음 범위를 검사합니다. 정확한 중간값은 짝수로 반올림합니다.

| 바인드 | 적용값 |
|---|---|
| −0.5, −0.1, 0.5 | 0 |
| 1.5, 2.5 | 2 |
| 3.5 | 4 |

```sql
SELECT ID FROM MB90_Q45S ORDER BY ID LIMIT ? OFFSET ?;
```

위 표본에 `2.5`와 `1.5`를 순서대로 바인드하면 두 행을 건너뛰고 ID 3과 4를 읽습니다.
반올림 후 음수(예: `-0.6`) 또는 2⁶³ 이상인 값, NaN, 무한대는 거부합니다. LIMIT·FETCH는 `ERR-02852`, OFFSET은 `ERR-02853`입니다.

## DURATION

LOG 테이블의 `_arrival_time`을 기준으로 조회할 시간 범위를 지정합니다.
장치가 보낸 측정 시각과 서버 도착 시각이 다르면 목적에 맞게 기준을 고르세요.
TAG의 시간축이나 사용자가 정의한 시각 열을 제한할 때는 `WHERE`를 사용합니다.

| 서버 설정 | 문장 내 위치 |
|---|---|
| `PARSER_COMPATIBILITY=0` (기본) | `WHERE` 뒤, `GROUP BY`와 `ORDER BY` 앞 |
| 기존 호환 설정(0 이외의 값) | `ORDER BY`와 `LIMIT` 등 뒤, SELECT의 마지막 |

예전 SQL의 위치가 다르면 서버 설정을 먼저 확인하고 해당 연결에 맞는 위치에 한 번만 지정합니다.

```text
duration_expr ::=
    'ALL'
  | number time_unit
  | number time_unit 'BEFORE' ( number time_unit | datetime_expr )
  | number time_unit 'AFTER' datetime_expr
  | 'FROM' datetime_expr 'TO' datetime_expr

time_unit ::= 'YEAR' | 'MONTH' | 'WEEK' | 'DAY' | 'HOUR' | 'MINUTE' | 'SECOND'
```

```sql
-- 최근 1시간 데이터
SELECT * FROM sensor_log DURATION 1 HOUR;

-- 1일 전의 시각을 끝으로 그 이전 1시간 범위
SELECT * FROM sensor_log DURATION 1 HOUR BEFORE 1 DAY;

-- 명시적 범위
SELECT * FROM sensor_log
DURATION FROM TO_DATE('2024-01-01','YYYY-MM-DD')
         TO TO_DATE('2024-01-31','YYYY-MM-DD');
```

`FROM ... TO ...`는 두 끝 시각을 모두 포함합니다. 마지막 쿼리의 끝은 1월 31일 **자정**이므로
그날 낮의 기록은 포함되지 않습니다. 고정된 기간을 재현하려면
[시작·끝 시각과 방향](/kr/dbms/sql/relative-time/)을 확인하세요.

---

## JOIN

아래 일반 조인은 `sensor_log`에 `id`, `name`, `value`가 있고 `devices`에 같은 타입으로
비교할 수 있는 `device_id`와 `name`, 위치 열 `location`이 있다고 가정합니다.
별도 실습 테이블이 필요하면 [세 테이블 조인](#multi-inner-join)부터 시작하세요.

### INNER JOIN (쉼표 방식)

```sql
SELECT t1.id, t2.name
  FROM sensor_log t1, devices t2
 WHERE t1.id = t2.device_id AND t1.value > 50;
```

### ANSI JOIN

```sql
-- INNER JOIN
SELECT t1.id, t2.name
  FROM sensor_log t1
  INNER JOIN devices t2 ON (t1.id = t2.device_id)
 WHERE t1.value > 50;

-- LEFT OUTER JOIN
SELECT t1.id, t2.location
  FROM sensor_log t1
  LEFT OUTER JOIN devices t2 ON (t1.name = t2.name);

-- RIGHT OUTER JOIN
SELECT t1.value, t2.name
  FROM sensor_log t1
  RIGHT OUTER JOIN devices t2 ON (t1.name = t2.name);
```

`INNER JOIN`은 양쪽에 일치하는 행만 남깁니다. `LEFT OUTER JOIN`은 장치 등록이 없는 로그도
남기고, `RIGHT OUTER JOIN`은 로그가 없는 장치도 남깁니다. 짝이 없는 쪽 열은 NULL입니다.
`FULL OUTER JOIN`은 지원하지 않습니다.

### 다중 INNER JOIN에서 앞선 테이블 참조하기 {#multi-inner-join}

{{< dbms_since "v9.0.0" >}}

Machbase 9.0 Standard Edition에서는 일반 `INNER JOIN`의 `ON` 조건에 **앞서 등장한 테이블 중 하나 이상과 새로 추가하는 오른쪽 테이블**을
함께 지정할 수 있습니다. `JOIN`과 `INNER JOIN`은 같습니다.

예를 들어 측정 테이블 H에 S를 ID로 연결한 뒤, 장비 테이블 A도 H의 장비 키 K로 직접 연결할 수 있습니다.

```text
S ─── H.ID = S.ID ─── H ─── H.K = A.K ─── A
```

[실습 파일 전체](/assets/dbms-9.0/sql/inner-join/samples.zip) ·
[기대 결과](/assets/dbms-9.0/sql/inner-join/expected.json)

#### 실습 데이터 준비

아래 세 테이블이 없는 실습 DB에서 각 문장을 순서대로 한 번씩 실행합니다. 05에서 H에 두 행을 추가하므로 02–04를 먼저 실행하세요.

[01-setup.sql](/assets/dbms-9.0/sql/inner-join/01-setup.sql)

```sql
CREATE LOG TABLE P169U_H (ID INTEGER, K INTEGER);
CREATE LOG TABLE P169U_S (ID INTEGER, K INTEGER);
CREATE LOG TABLE P169U_A (ID INTEGER, K INTEGER);
INSERT INTO P169U_H VALUES (1, 9);
INSERT INTO P169U_S VALUES (1, 10);
INSERT INTO P169U_A VALUES (1, 9);
```

| 테이블 | 별칭 | ID | K |
|---|---|---:|---:|
| P169U_H | H | 1 | 9 |
| P169U_S | S | 1 | 10 |
| P169U_A | A | 1 | 9 |

#### 한 테이블에 두 테이블 연결하기

[02-multiple-join.sql](/assets/dbms-9.0/sql/inner-join/02-multiple-join.sql)

```sql
SELECT H.ID
  FROM P169U_H H
  JOIN P169U_S S ON H.ID = S.ID
  JOIN P169U_A A ON H.K = A.K;
```

| ID |
| ---: |
| 1 |

첫 번째 `ON`은 H와 S의 ID가 모두 1인 행을 연결합니다. 다음 `ON`에서는 H와 A의 K가 모두 9이므로 한 행이 나옵니다. 마지막 조건을 `S.K = A.K`로 바꾸면
10과 9를 비교하므로 결과는 0행입니다.

#### 앞선 두 테이블의 컬럼 함께 사용하기

A의 장비 키는 H와, 측정 ID는 S와 일치해야 한다면 두 조건을 `AND`로 연결합니다.

[03-composite.sql](/assets/dbms-9.0/sql/inner-join/03-composite.sql)

```sql
SELECT H.ID, S.K AS S_KEY, A.K AS A_KEY
  FROM P169U_H H
  JOIN P169U_S S ON H.ID = S.ID
  JOIN P169U_A A ON H.K = A.K AND S.ID = A.ID;
```

| ID | S_KEY | A_KEY |
| ---: | ---: | ---: |
| 1 | 10 | 9 |

일치하는 행이 여러 개면 조건을 만족하는 모든 조합이 나옵니다. 양쪽 값이 모두 NULL이어도 `=`로는 일치하지 않습니다.

#### 이전 버전과 Cluster에서 같은 결과 얻기 {#inner-join-compat}

이전 Standard 버전과 Cluster에서는 일반 INNER JOIN의 각 `ON`이 바로 앞 테이블과 새 테이블을 참조해야 합니다. 02의 조건을 그대로 유지하려면 테이블을
쉼표로 나열하고 두 조건을 `WHERE`에 적습니다.

[04-compatibility.sql](/assets/dbms-9.0/sql/inner-join/04-compatibility.sql)

```sql
SELECT H.ID
  FROM P169U_H H, P169U_S S, P169U_A A
 WHERE H.ID = S.ID AND H.K = A.K;
```

| ID |
| ---: |
| 1 |

이 변환은 일반 INNER JOIN에 사용합니다. `LEFT JOIN`으로 바꾸면 일치하는 오른쪽 행이 없어도 왼쪽 행이 남습니다.
[일반 JOIN과 시계열 JOIN 비교](/kr/dbms/query/joins/ordinary/)

#### 자기 조인으로 범위 안의 값 찾기 {#inner-self-range}

Standard에서 H에 두 행을 추가한 뒤 같은 테이블을 세 번 참조합니다. 이 문장 안에서 A와 B는 각각 구간의 시작과 끝을, C는 구간 안에서 찾을 값을 나타냅니다.

[05-self-join.sql](/assets/dbms-9.0/sql/inner-join/05-self-join.sql)

```sql
INSERT INTO P169U_H VALUES (2, 9);
INSERT INTO P169U_H VALUES (3, 4);

SELECT A.ID AS LO_ID, B.ID AS HI_ID, C.ID AS MATCH_ID
  FROM P169U_H A
  JOIN P169U_H B ON A.ID < B.ID
  JOIN P169U_H C ON C.ID BETWEEN A.ID AND B.ID
 ORDER BY A.ID, B.ID, C.ID;
```

| LO_ID | HI_ID | MATCH_ID |
| ---: | ---: | ---: |
| 1 | 2 | 1 |
| 1 | 2 | 2 |
| 1 | 3 | 1 |
| 1 | 3 | 2 |
| 1 | 3 | 3 |
| 2 | 3 | 2 |
| 2 | 3 | 3 |

`BETWEEN`은 양끝을 포함합니다. 구간 (1, 2)에서 2행, (1, 3)에서 3행, (2, 3)에서 2행이 나와 총 7행입니다.

#### 실습 테이블 정리

실습에서 만든 세 테이블과 데이터를 삭제합니다.

[06-cleanup.sql](/assets/dbms-9.0/sql/inner-join/06-cleanup.sql)

```sql
DROP TABLE P169U_A;
DROP TABLE P169U_S;
DROP TABLE P169U_H;
```

### ON에서 참조할 수 있는 입력 {#inner-join-scope}

Machbase 9.0 Standard Edition에서 `FROM H` 뒤에 S, A, B를 차례로 INNER JOIN하면 각 단계의 `ON`은 새 입력과 앞선 입력 중 하나
이상을 참조해야 합니다. 참조 범위는 SQL에 적은 순서로 판단합니다.

| 단계 | 앞선 입력 | 새 입력 | 조건 예 |
|---|---|---|---|
| 1 | H | S | `H.ID = S.ID` |
| 2 | H, S | A | `H.K = A.K AND S.ID = A.ID` |
| 3 | H, S, A | B | `H.ID = B.ID` |

**참조 범위는 ON 전체를 기준으로 검사합니다.** 개별 `AND` 항에 한쪽 입력만 사용하는 필터를 둘 수 있습니다. 모든 입력이 실제로 연결되는지는 `ON`과 `WHERE`를 함께 확인합니다.

예를 들어 `ON H.ID > 0 AND A.K > 0`은 양쪽 값을 각각 검사할 뿐 H와 A의 관계를 정하지 않습니다. 이런 형태의 기존 SQL에서
`WHERE H.ID = A.ID`가 연결 조건이 될 수 있습니다. 새 쿼리는 테이블 간 관계를 `ON`에 직접 적으면 확인하기 쉽습니다.

OUTER JOIN이나 시계열 JOIN을 섞어 쓰면 각 JOIN의 입력 순서와 매칭 규칙을 따릅니다. 테이블 유형별 제약도 그대로 적용됩니다.

### JOIN 오류 해결 {#inner-join-errors}

H와 S에 A를 추가하는 단계에서 다음 항목을 확인합니다.
뒤에서 합류할 B를 먼저 참조한 경우와 현재 단계에 필요한 연결 조건이 빠진 경우는 오류 번호가 다릅니다.

| 오류 | 조건 예 | 확인할 내용 |
|---|---|---|
| [`ERR-02393`](/kr/dbms/reference/error-codes/#join-future) | `A.ID = B.ID` | B가 아직 등장하지 않았습니다. B를 연결하는 단계에서 참조하세요. |
| `ERR-02101` | `H.K = S.K` | 새 입력 A가 빠졌습니다. |
| `ERR-02101` | `A.ID > 0`, `1 = 1` | 앞선 입력과 새 입력을 함께 참조하세요. |
| `ERR-02101` | `H.ID > 0 AND A.K > 0` | `WHERE`까지 포함해도 A와 연결하는 조건이 없습니다. |
| `ERR-02014` | `ID = A.ID` | `H.ID`나 `S.ID`처럼 의도한 별칭을 지정하세요. |
| `ERR-02236` | FROM 입력 33개 | 한 SELECT에 최대 32개입니다. 자기 조인의 별칭도 각각 셉니다. |

---

## SERIES BY

정렬된 결과에서 조건을 연속으로 만족하는 구간을 구합니다. `WHERE`로 중간 행을
먼저 없애면 별도 구간이 하나로 합쳐질 수 있습니다. [실습 데이터](/kr/dbms/sql/syntax/series-syntax/)에서
아래 `t1`을 준비할 수 있습니다.

```text
'ORDER BY' expr 'SERIES BY' condition_expr
```

```sql
-- C2 > 1을 연속으로 만족하는 레코드 그룹 조회
SELECT c1, c2, SERIESNUM() AS grp
  FROM t1
 ORDER BY c1
 SERIES BY c2 > 1;
```

---

## SUBQUERY

인라인 뷰, 저장 VIEW, CTE를 조인하면 바깥 `ON`에서는 각 입력의 SELECT 목록이 공개한 컬럼과 별칭을 사용합니다. ON 안의 스칼라 서브쿼리와
`IN (subquery)`에 관한 기존 제한도 적용됩니다. [ON의 참조 범위](#inner-join-scope)

```sql
-- FROM 절 서브쿼리 (인라인 뷰)
SELECT a.name, a.avg_val
  FROM (SELECT name, AVG(value) AS avg_val FROM sensor_log GROUP BY name) a
 WHERE a.avg_val > 50;

-- WHERE 절 서브쿼리
SELECT * FROM sensor_log
 WHERE value > (SELECT AVG(value) FROM sensor_log);

-- IN 절 서브쿼리
SELECT * FROM sensor_log
 WHERE name IN (SELECT name FROM devices WHERE status = 'ACTIVE');
```

### 바깥 행에 따라 존재 여부 확인

{{< dbms_since "v9.0.0" >}}

Standard Edition의 `WHERE EXISTS` 안에서는 바깥 행의 열을 참조할 수 있습니다.
아래는 독립된 실습 DB에서 LOOKUP 테이블 `Q45COR`를 만들고 바깥 행별로 조건을 검사합니다.

```sql
CREATE LOOKUP TABLE Q45COR(id INTEGER PRIMARY KEY);
INSERT INTO Q45COR VALUES (1);
INSERT INTO Q45COR VALUES (2);
SELECT id FROM Q45COR o
WHERE EXISTS (SELECT 1 WHERE o.id = 2)
ORDER BY id;
```

1번에서는 안쪽 조회가 0행이고 2번에서만 1행이므로 결과는 2번 한 건입니다.
`JOIN ... ON`의 스칼라 하위 조회와 `IN (SELECT ...)`에는 별도 제한이 적용됩니다.
[여러 원본을 결합할 때의 제약](/kr/dbms/sql/syntax/cte-syntax/#여러-테이블을-결합할-때)을 확인하세요.
조회가 끝났으면 직접 만든 `Q45COR`만 `DROP TABLE Q45COR;`로 정리합니다.

---

## CASE 문

{{< sql_syntax name="case" >}}

`CASE`는 위에서 처음으로 일치한 조건의 결과를 사용합니다. 모두 일치하지 않고
`ELSE`도 없으면 NULL을 반환합니다. 아래 분류 예제는 80 이상을 먼저 검사합니다.
값이 NULL이면 두 조건을 모두 통과하지 못하므로 `LOW`가 됩니다.
미수신 상태를 따로 표시하려면 맨 앞에 `WHEN value IS NULL THEN 'UNKNOWN'`을 추가하세요.

```text
-- simple CASE
CASE expr
    WHEN value1 THEN result1
    [ WHEN value2 THEN result2 ... ]
    [ ELSE default_result ]
END

-- searched CASE
CASE
    WHEN condition1 THEN result1
    [ WHEN condition2 THEN result2 ... ]
    [ ELSE default_result ]
END
```

```sql
SELECT name,
       value,
       CASE
           WHEN value >= 80 THEN 'HIGH'
           WHEN value >= 40 THEN 'MID'
           ELSE 'LOW'
       END AS level
  FROM sensor_log;
```

### CASE 숫자 결과 타입 {#case-number}

{{< dbms_since "v9.0.0" >}}

정수와 실수만 있는 분기에서 LONG 또는 ULONG을 FLOAT·DOUBLE과 섞으면 분기 순서와 관계없이 `DECIMAL(65,30)`을 반환합니다.

```sql
SELECT CASE WHEN 1 = 1 THEN CAST(9007199254740993 AS LONG)
            ELSE CAST(-2.5 AS DOUBLE) END AS V;
```

결과는 마지막 숫자 3까지 보존한 `9007199254740993`입니다. 선택한 실수가 정수부 35자리와 소수부 30자리에 손실 없이 들어가지 않으면 변환 오류가 납니다. 예를 들어 `1e-31`을 0으로 바꾸지 않습니다.
SELECT에서 분기 중 하나가 이미 DECIMAL이고 다른 분기가 FLOAT·DOUBLE이면 결과는 DOUBLE이어서 큰 정수가 반올림될 수 있습니다. 기존 VIEW는 `DESC`의 타입과 실제 결과 타입, 앱의 타입 매핑을 대조하세요.

---

## PIVOT

인라인 뷰의 집계 결과를 행에서 열로 변환합니다. 아래는 단일 집계의 기본형입니다.
여러 집계와 동적 열을 지정할 때는 [PIVOT 전체 문법](/kr/dbms/sql/syntax/pivot-syntax/#pivot-bnf)을 사용하세요.

```text
'PIVOT' '(' aggregate_func '(' column ')' 'FOR' pivot_column 'IN' '(' value_list ')' ')'
```

```sql
SELECT *
  FROM (SELECT regtime, tagid, dvalue FROM result_d)
 PIVOT (SUM(dvalue) FOR tagid IN ('AXIS_X', 'AXIS_Y', 'AXIS_Z'));
```

---

## UNION ALL

```text
select_stmt 'UNION ALL' select_stmt
```

두 SELECT의 결과를 [열 위치에 따라 결합](/kr/dbms/sql/syntax/set-operator-syntax/)합니다.
열 수가 같고 각 위치의 타입이 호환되어야 합니다. 일반 집합 연산은 `UNION ALL`만 지원합니다.
재귀 CTE 내부에서 초기항과 재귀항을 잇는 `UNION`은 별도로 허용됩니다.

```sql
SELECT id, name FROM table_a
UNION ALL
SELECT id, name FROM table_b;
```

---

## SAVE DATA INTO

SELECT 결과를 [서버의 CSV 파일로 저장](/kr/dbms/sql/syntax/save-data-into-syntax/)합니다.
같은 이름의 파일이 있으면 새 경로를 지정하세요.

```text
'SAVE DATA INTO' 'file_path'
    [ 'HEADER' ( 'ON' | 'OFF' ) ]
    [ ( 'FIELDS' | 'COLUMNS' )
        [ 'TERMINATED BY' char ]
        [ 'ENCLOSED BY' char ] ]
    [ 'ENCODED BY' encoding ]
    'AS' select_stmt
```

```sql
SAVE DATA INTO '/tmp/sensor_data.csv' HEADER ON AS SELECT * FROM sensor_log;
```

---

## 관련 문서

- [WITH / CTE](/kr/dbms/sql/syntax/cte-syntax/) — 일반 CTE와 재귀 CTE
- [건물별 센서 집계 실습](/kr/dbms/tables/tag/patterns-scenarios/#building-sensors)
- [힌트 사전](/kr/dbms/sql/syntax/select-hint-syntax/) - SELECT 쿼리 성능 최적화 힌트
- [SERIES BY](/kr/dbms/sql/syntax/series-syntax/) - 연속 조건 그룹화 상세 설명
- [PIVOT](/kr/dbms/sql/syntax/pivot-syntax/) - 행-열 변환 상세 예시
- [SEARCH/ESEARCH/REGEXP](/kr/dbms/sql/syntax/search-esearch-regexp-syntax/) - 텍스트 검색 상세
- [DURATION 상대 시간 표현](/kr/dbms/sql/relative-time/) - 시간 범위 표현 전체 목록

## 인용 파일 경로와 DFQ

{{< dbms_since "v9.0.0" >}}

```sql
SELECT * FROM '/srv/dfq/sensor.csv' LIMIT 3;
SELECT * FROM "/srv/dfq/sensor.csv" LIMIT 3;
SELECT id,v FROM READ('/srv/dfq/sensor.csv','type.v=LONG') WHERE v>=30;
```

인용 이름은 기존 테이블과 뷰를 먼저 해석하고 정확히 없는 경우 파일 조회를 시도합니다.
관계의 SELECT 권한 오류를 파일 조회로 대체하지 않습니다. 한정된 관계 이름과 인용되지
않은 이름은 기존 SQL 관계 규칙을 따릅니다. 옵션이 필요하면 명시 [READ](/kr/dbms/sql/syntax/read-syntax/)를 사용합니다.
